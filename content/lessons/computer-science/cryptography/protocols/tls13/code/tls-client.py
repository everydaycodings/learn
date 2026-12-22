# A real TLS 1.3 client with certificate checking switched on, talking to a server on this computer (127.0.0.1), so no network is needed.
# Needs `cryptography` to make a one-day test certificate. Run with: python3 tls-client.py
import datetime
import socket
import ssl
import tempfile
import threading
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID

# @step certificate
key = ec.generate_private_key(ec.SECP256R1())
name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "localhost")])
now = datetime.datetime.now(datetime.timezone.utc)
cert = (
    x509.CertificateBuilder()
    .subject_name(name).issuer_name(name)  # @note The issuer is the subject: the certificate vouches for itself. Only a client told to trust this exact certificate will accept it.
    .public_key(key.public_key()).serial_number(x509.random_serial_number())
    .not_valid_before(now - datetime.timedelta(minutes=5)).not_valid_after(now + datetime.timedelta(days=1))
    .add_extension(x509.SubjectAlternativeName([x509.DNSName("localhost")]), critical=False)  # @note The one name this certificate is good for. Clients match the name they wanted against this list.
    .sign(key, hashes.SHA256())
)
cert_pem = cert.public_bytes(serialization.Encoding.PEM)
key_pem = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
# @end

# @step server
folder = Path(tempfile.mkdtemp())
(folder / "cert.pem").write_bytes(cert_pem)
(folder / "key.pem").write_bytes(key_pem)
server_ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
server_ctx.minimum_version = ssl.TLSVersion.TLSv1_3  # @note The server only speaks TLS 1.3.
server_ctx.load_cert_chain(folder / "cert.pem", folder / "key.pem")
listener = socket.socket()
listener.bind(("127.0.0.1", 0))  # @note Port 0 means "any free port". Only this computer can connect to 127.0.0.1.
listener.listen()
port = listener.getsockname()[1]

def serve():
    while True:
        conn, _ = listener.accept()
        try:
            with server_ctx.wrap_socket(conn, server_side=True) as tls:
                tls.sendall(b"echo " + tls.recv(100))
        except (ssl.SSLError, OSError):
            conn.close()  # the client walked away during the handshake

threading.Thread(target=serve, daemon=True).start()
# @end

# @step client
def connect(server_name, trusted=None):
    ctx = ssl.create_default_context(cadata=trusted.decode() if trusted else None)  # @note The default context turns certificate checking and name checking on. Here it trusts the one certificate we give it (or the system's roots when we give none).
    ctx.minimum_version = ssl.TLSVersion.TLSv1_3
    with socket.create_connection(("127.0.0.1", port)) as raw:
        with ctx.wrap_socket(raw, server_hostname=server_name) as tls:  # @note server_hostname is the name the user asked for. The library checks it against the certificate.
            tls.sendall(b"hello from the client")
            return tls.version(), tls.recv(100).decode()

version, reply = connect("localhost", cert_pem)
print("version:", "TLS 1.3" if version == "TLSv1.3" else version)
print("reply:", reply)
# @end

# @step refusals
def refused(server_name, trusted):
    try:
        connect(server_name, trusted)
    except ssl.SSLCertVerificationError:  # @note Raised when the certificate does not check: wrong name, unknown issuer, expired.
        return "rejected"
    return "accepted"

print("wrong name:", refused("wrong.example", cert_pem))  # @note Same certificate, same key, but the name asked for is not in it.
print("unknown issuer:", refused("localhost", None))  # @note Nothing says to trust this certificate, so a self-made one is refused.
# @end
