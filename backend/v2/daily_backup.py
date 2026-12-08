"""Publish one encrypted, restorable SQL-and-files snapshot per UTC day."""
import argparse
import asyncio
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import logging
import os
from pathlib import Path
import re
import subprocess
import tarfile
from tempfile import TemporaryDirectory

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

from .backup import backup, file_hash, restore
from .config import Settings
from .db import connect

DAILY_BACKUP_LOCK = 76010212
RETENTION_DAYS = 14
PREFIX = 'daily/'
ARCHIVE_NAME = re.compile(r'daily/(\d{4}-\d{2}-\d{2})\.tar\.gz\.age')
logger = logging.getLogger(__name__)


@dataclass(frozen=True, repr=False)
class BackupTarget:
    bucket: str
    recipient: str
    endpoint: str
    region: str
    access_key: str
    secret_key: str

    @classmethod
    def from_env(cls):
        fields = ('BUCKET', 'RECIPIENT', 'ENDPOINT', 'REGION', 'ACCESS_KEY', 'SECRET_KEY')
        values = [os.environ.get('MF_BACKUP_'+field, '') for field in fields]
        if not any(values):
            return None
        if not all(values) or not re.fullmatch(r'age1[a-z0-9]{58,64}', values[1]) or not values[2].startswith('https://'):
            raise ValueError('Daily backup configuration is incomplete')
        return cls(*values)

    def remote(self):
        return boto3.client('s3', endpoint_url=self.endpoint, region_name=self.region,
                            aws_access_key_id=self.access_key, aws_secret_access_key=self.secret_key,
                            config=Config(connect_timeout=10, read_timeout=60, retries={'max_attempts':3},
                                          s3={'addressing_style':'virtual'},
                                          request_checksum_calculation='when_required',
                                          response_checksum_validation='when_required'))


def age_command(args):
    proc = subprocess.run(['age', *args], capture_output=True, timeout=1800)
    if proc.returncode:
        raise ValueError('age could not process the backup archive')


def make_archive(settings, recipient, path):
    with TemporaryDirectory(prefix='mf-snapshot-') as scratch:
        snapshot = Path(scratch)/'snapshot'
        manifest = backup(settings, snapshot, wait_for_lock=False)
        cleartext = Path(scratch)/'snapshot.tar.gz'
        with tarfile.open(cleartext, 'w:gz', compresslevel=3) as archive:
            for source in sorted(snapshot.rglob('*')):
                if source.is_file():
                    archive.add(source, arcname=source.relative_to(snapshot).as_posix())
        age_command(['--encrypt', '--recipient', recipient, '-o', str(path), str(cleartext)])
        return {'files':len(manifest['files']), 'receipts':len(manifest['assistant_receipts'])}


def restore_archive(settings, archive_path, identity_file):
    with TemporaryDirectory(prefix='mf-restore-') as scratch:
        scratch = Path(scratch)
        cleartext = scratch/'snapshot.tar.gz'
        age_command(['--decrypt', '--identity', str(identity_file), '-o', str(cleartext), str(archive_path)])
        snapshot = scratch/'snapshot'
        with tarfile.open(cleartext, 'r:gz') as archive:
            for member in archive:
                valid = (member.name in {'database.dump', 'manifest.json'}
                         or re.fullmatch(r'blobs/objects/[a-f0-9]{2}/[a-f0-9]{32}', member.name)
                         or re.fullmatch(r'receipts/assistant-(?:photo-)?pilot-v1/(?:admin/)?[a-f0-9]{64}\.json', member.name))
                if not member.isfile() or not valid:
                    raise ValueError('Unexpected backup archive entry')
                archive.extract(member, snapshot, filter='data')
        return restore(settings, snapshot)


def object_head(remote, bucket, key):
    try:
        return remote.head_object(Bucket=bucket, Key=key)
    except ClientError as exc:
        if exc.response['Error']['Code'] in {'404', 'NoSuchKey', 'NotFound'}:
            return None
        raise


def prune(remote, bucket, today):
    oldest = (today-timedelta(days=RETENTION_DAYS-1)).isoformat()
    for page in remote.get_paginator('list_objects_v2').paginate(Bucket=bucket, Prefix=PREFIX):
        for item in page.get('Contents', []):
            match = ARCHIVE_NAME.fullmatch(item['Key'])
            if match and match[1] < oldest:
                remote.delete_object(Bucket=bucket, Key=item['Key'])


def verified_size(head):
    if head and head.get('ContentLength', 0) > 0 and re.fullmatch(r'[a-f0-9]{64}', head.get('Metadata', {}).get('sha256','')):
        return head['ContentLength']
    return None


def publish_daily(settings, target, today):
    key = f'{PREFIX}{today.isoformat()}.tar.gz.age'
    with connect(settings, autocommit=True) as conn:
        if not conn.execute('SELECT pg_try_advisory_lock(%s) AS locked', (DAILY_BACKUP_LOCK,)).fetchone()['locked']:
            return False
        remote = target.remote()
        head = object_head(remote, target.bucket, key)
        if not verified_size(head):
            with TemporaryDirectory(prefix='mf-daily-') as directory:
                archive = Path(directory)/'snapshot.tar.gz.age'
                counts = make_archive(settings, target.recipient, archive)
                checksum = file_hash(archive)
                remote.upload_file(str(archive), target.bucket, key, ExtraArgs={'Metadata':{'sha256':checksum}})
                head = object_head(remote, target.bucket, key)
                if verified_size(head) != archive.stat().st_size or head['Metadata']['sha256'] != checksum:
                    raise ValueError('Remote verification failed')
            logger.info('Daily backup published %s bytes=%s files=%s receipts=%s',
                        key, head['ContentLength'], counts['files'], counts['receipts'])
        prune(remote, target.bucket, today)
        return True


def download(remote, bucket, key, destination):
    if not ARCHIVE_NAME.fullmatch(key):
        raise ValueError('Expected a daily backup key')
    head = object_head(remote, bucket, key)
    if not verified_size(head):
        raise ValueError('Backup or checksum missing')
    remote.download_file(bucket, key, str(destination))
    if destination.stat().st_size != head['ContentLength'] or file_hash(destination) != head['Metadata']['sha256']:
        raise ValueError('Downloaded backup verification failed')


async def run_worker(settings, target):
    while True:
        today = datetime.now(timezone.utc).date()
        try:
            complete = await asyncio.to_thread(publish_daily, settings, target, today)
        except Exception as exc:
            # Exceptions from storage SDKs can contain signed URLs and credentials.
            logger.error('Daily backup failed (%s); retry in 5 minutes', type(exc).__name__)
            complete = False
        next_day = datetime.combine(today+timedelta(days=1), datetime.min.time(), timezone.utc)
        await asyncio.sleep(max(1, (next_day-datetime.now(timezone.utc)).total_seconds()) if complete else 300)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Restore an encrypted backup into an empty, separately named copy')
    parser.add_argument('archive', type=Path)
    parser.add_argument('--identity', type=Path, required=True)
    args = parser.parse_args()
    result = restore_archive(Settings.from_env(), args.archive, args.identity)
    print(f"Restored {result['file_count']} private files")
