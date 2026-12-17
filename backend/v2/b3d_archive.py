"""Private, replaceable object storage for completed B3D files.

Only the application can address an object. There are no public bucket paths
or browser credentials. Keys contain no account, cabinet or customer names.
"""
import os
import re
from functools import lru_cache

import boto3
from botocore.config import Config
from fastapi import HTTPException


def configured():
    return os.getenv('MF_B3D_STORAGE') == 's3'


@lru_cache(maxsize=1)
def storage():
    params = {name: os.getenv('MF_B3D_S3_' + name, '') for name in
              ('ENDPOINT', 'BUCKET', 'REGION', 'ACCESS_KEY_ID', 'SECRET_ACCESS_KEY')}
    if (not all(params.values()) or not re.fullmatch(r'https://[a-zA-Z0-9.-]+/?', params['ENDPOINT'])
            or not re.fullmatch('[a-z0-9-]{3,63}', params['BUCKET'])):
        raise HTTPException(503, 'B3D_STORAGE_CONFIGURATION')
    client = boto3.client('s3', endpoint_url=params['ENDPOINT'], region_name=params['REGION'],
                          aws_access_key_id=params['ACCESS_KEY_ID'], aws_secret_access_key=params['SECRET_ACCESS_KEY'],
                          config=Config(signature_version='s3v4', s3={'addressing_style': 'virtual'},
                                        request_checksum_calculation='when_required',
                                        response_checksum_validation='when_required',
                                        connect_timeout=5, read_timeout=35, retries={'max_attempts': 2}))
    return client, params['BUCKET']


def address(job):
    key = job['id']
    if not re.fullmatch('[0-9a-f]{32}', key):
        raise ValueError('B3D_KEY')
    client, bucket = storage()
    return client, {'Bucket': bucket, 'Key': 'models/v1/' + key + '.b3d'}


def store(job, path):
    client, key = address(job)
    with path.open('rb') as src:
        client.put_object(**key, Body=src, ContentLength=job['bytes'], ContentType='application/octet-stream',
                          CacheControl='private, no-store', Metadata={'sha256': job['hash']})
    check(job, client.head_object(**key))


def check(job, obj):
    if (obj['ContentLength'] != job['bytes'] or obj.get('Metadata', {}).get('sha256') != job['hash']):
        raise HTTPException(409, 'B3D_STORAGE_MISMATCH')


def download(job):
    client, key = address(job)
    obj = client.get_object(**key)
    try:
        check(job, obj)
        return obj['Body'].read(job['bytes'] + 1)
    finally:
        obj['Body'].close()


def remove(job):
    client, key = address(job)
    client.delete_object(**key)
