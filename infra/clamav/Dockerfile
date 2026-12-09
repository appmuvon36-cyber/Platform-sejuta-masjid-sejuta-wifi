# ClamAV daemon for the document-scanning worker (apps/worker), reachable only on
# the Railway private network as clamav.railway.internal:3310.
#
# Tuned for a 1 GB memory limit: by default clamd loads a second copy of the
# signature database while reloading, and freshclam loads a third copy to test
# each download. Both are turned off so peak memory stays near one database.
# During a reload clamd pauses scanning for a few seconds; the worker retries.
FROM clamav/clamav:stable

RUN set -eu; \
    for key in ConcurrentDatabaseReload TCPAddr TCPSocket; do \
      sed -i "/^#\?${key}\b/d" /etc/clamav/clamd.conf; \
    done; \
    sed -i "/^#\?TestDatabases\b/d" /etc/clamav/freshclam.conf; \
    { echo "ConcurrentDatabaseReload no"; \
      echo "TCPSocket 3310"; \
      echo "TCPAddr ::"; } >> /etc/clamav/clamd.conf; \
    echo "TestDatabases no" >> /etc/clamav/freshclam.conf
