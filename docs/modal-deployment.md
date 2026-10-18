# Modal deployment

The demo API runs at https://cliffow29--inform-api.modal.run.
It uses the public `QeeeeK/donut-inbody` checkpoint at the revision pinned in
`modal_deploy.py`. The model is included in the image, so cold starts do not
download it again.

Install the CLI and log in first: `uv tool install modal`, then `modal token new`.

The backend needs a database and session signing key, so create the Modal secret
`inform-backend` once before the first deploy (`modal_deploy.py` attaches it to the
API function). Use real values; these are placeholders:

```sh
modal secret create inform-backend \
  DATABASE_URL='postgresql://user:password@host/dbname?sslmode=require' \
  SESSION_SECRET='<random 48+ char string>' \
  GOOGLE_CLIENT_ID='<id>.apps.googleusercontent.com' \
  GOOGLE_CLIENT_SECRET='<secret>' \
  GOOGLE_REDIRECT_URI='https://cliffow29--inform-api.modal.run/auth/google/callback' \
  FRONTEND_URL='https://try-inform.vercel.app'
```

`DATABASE_URL` and `SESSION_SECRET` are required. The Google keys are optional, but
set all three together or Google sign-in stays off. `FRONTEND_URL` is optional and
defaults to the first non-localhost entry in `ALLOWED_ORIGINS`. Do not set
`ALLOW_INSECURE_COOKIES` here. `ALLOWED_ORIGINS` is already set in `modal_deploy.py`.

Pointing `DATABASE_URL` at the same database Render uses shares users and scan
history between the two backends; a different database keeps them separate.
Apply migrations to that database before deploying (`alembic upgrade head` from
`backend/`); deploying does not run them. If Google sign-in is used through Modal,
add the Modal `GOOGLE_REDIRECT_URI` above to the authorized redirect URIs in the
Google Cloud console.

```sh
modal deploy modal_deploy.py
python tests/smoke_modal.py https://cliffow29--inform-api.modal.run
```

On this Windows machine, the network certificate requires the system trust store.
The deployment command used was:

```powershell
$env:PYTHONUTF8 = "1"
uv --system-certs run --no-project --python 3.12 --with modal --with truststore python -c "import truststore,runpy; truststore.inject_into_ssl(); runpy.run_module('modal',run_name='__main__')" deploy modal_deploy.py
```

Set Vercel's production `NEXT_PUBLIC_API_URL` to that API URL and redeploy the
frontend for the new value to take effect.

CPU is the default and was deployed without adding a payment method. Usage
consumes Modal's monthly free credits; this is not unlimited free hosting.
One container handles requests and shuts down after five minutes of inactivity.
Read jobs are held in memory and disappear when the container stops or redeploys;
users should finish confirmation and generate their plan during the same session.
Live reads are serialized to keep memory use bounded while polling remains concurrent.
