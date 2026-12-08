"""One process entrypoint, independent of hosting provider shell-command parsing."""
import os
import logging
import uvicorn
from .app import create_app
from .config import Settings
from .daily_backup import BackupTarget
from .security import WebPolicy
from .startup import prepare
from .mail import validate_mail_config


def main():
    settings=Settings.from_env()
    policy=WebPolicy.from_env() if os.environ.get('MF_SECURITY_API','enabled')=='enabled' else None
    provider=validate_mail_config()
    logging.getLogger('backend.v2.daily_backup').setLevel(logging.INFO)
    logging.getLogger('backend.v2.daily_backup').addHandler(logging.StreamHandler())
    try:
        backup_target=BackupTarget.from_env()
    except ValueError:
        # Backups retry at next healthy deploy. A storage configuration error must not take the site down.
        logging.getLogger('backend.v2.daily_backup').error('Daily backups disabled: incomplete configuration')
        backup_target=None
    print('Email verification provider: '+provider,flush=True)
    print('Stage 6 validating staging database and migrations',flush=True)
    prepare(settings)
    print('Stage 6 starting HTTP server; legacy transport and outbox dispatch disabled',flush=True)
    uvicorn.run(create_app(settings,policy,dispatch_constructor_orders=True,backup_target=backup_target),host='0.0.0.0',port=int(os.environ.get('PORT','8000')),
                access_log=False,proxy_headers=False)


if __name__=='__main__':
    main()
