# ClamAV service

Railway service `clamav` builds this directory (root `/infra/clamav`). It runs
clamd and freshclam from the official image with a 1 GB-friendly configuration
(see the Dockerfile comments) and listens on TCP 3310 on all addresses, which
on Railway means the private IPv6 network only: the service has no public
domain. The worker reads it through `SMSW_CLAMAV_HOST=clamav.railway.internal`.
