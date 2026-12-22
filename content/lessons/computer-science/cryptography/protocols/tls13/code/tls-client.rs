// Cargo.toml:  openssl = "=0.10.83"   (the OpenSSL library, called from Rust)
// A real TLS 1.3 client with certificate checking switched on, talking to a server on this computer (127.0.0.1), so no network is needed.
// The one-day test certificate is made here with the same crate. Run with: cargo run
use openssl::asn1::Asn1Time;
use openssl::bn::BigNum;
use openssl::ec::{EcGroup, EcKey};
use openssl::hash::MessageDigest;
use openssl::nid::Nid;
use openssl::pkey::PKey;
use openssl::ssl::{SslAcceptor, SslConnector, SslMethod, SslVersion};
use openssl::x509::extension::SubjectAlternativeName;
use openssl::x509::{X509, X509NameBuilder};
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::thread;

fn main() {
    // @step certificate
    let key = PKey::from_ec_key(EcKey::generate(&EcGroup::from_curve_name(Nid::X9_62_PRIME256V1).unwrap()).unwrap()).unwrap();
    let mut name = X509NameBuilder::new().unwrap();
    name.append_entry_by_nid(Nid::COMMONNAME, "localhost").unwrap();
    let name = name.build();
    let mut b = X509::builder().unwrap();
    b.set_version(2).unwrap();
    b.set_serial_number(&BigNum::from_u32(1).unwrap().to_asn1_integer().unwrap()).unwrap();
    b.set_subject_name(&name).unwrap();
    b.set_issuer_name(&name).unwrap(); // @note The issuer is the subject: the certificate vouches for itself. Only a client told to trust this exact certificate will accept it.
    b.set_pubkey(&key).unwrap();
    b.set_not_before(&Asn1Time::days_from_now(0).unwrap()).unwrap();
    b.set_not_after(&Asn1Time::days_from_now(1).unwrap()).unwrap();
    let san = SubjectAlternativeName::new().dns("localhost").build(&b.x509v3_context(None, None)).unwrap(); // @note The one name this certificate is good for. Clients match the name they wanted against this list.
    b.append_extension(san).unwrap();
    b.sign(&key, MessageDigest::sha256()).unwrap();
    let cert = b.build();
    // @end

    // @step server
    let mut acceptor = SslAcceptor::mozilla_modern_v5(SslMethod::tls()).unwrap();
    acceptor.set_private_key(&key).unwrap();
    acceptor.set_certificate(&cert).unwrap();
    acceptor.set_min_proto_version(Some(SslVersion::TLS1_3)).unwrap(); // @note The server only speaks TLS 1.3.
    let acceptor = acceptor.build();
    let listener = TcpListener::bind("127.0.0.1:0").unwrap(); // @note Port 0 means "any free port". Only this computer can connect to 127.0.0.1.
    let port = listener.local_addr().unwrap().port();
    thread::spawn(move || {
        for tcp in listener.incoming() {
            if let Ok(mut tls) = acceptor.accept(tcp.unwrap()) {
                let mut buf = [0u8; 100];
                let n = tls.read(&mut buf).unwrap_or(0);
                let _ = tls.write_all(&[b"echo ".as_slice(), &buf[..n]].concat());
            } // else the client walked away during the handshake
        }
    });
    // @end

    // @step client
    let connect = |server_name: &str, trusted: Option<&X509>| -> Result<(String, String), String> {
        let mut builder = SslConnector::builder(SslMethod::tls()).unwrap(); // @note The builder loads the system's roots and turns certificate checking on.
        if let Some(c) = trusted {
            builder.cert_store_mut().add_cert(c.clone()).unwrap();
        }
        builder.set_min_proto_version(Some(SslVersion::TLS1_3)).unwrap();
        let mut tls = builder.build().connect(server_name, TcpStream::connect(("127.0.0.1", port)).unwrap()).map_err(|e| e.to_string())?; // @note connect takes the name the user asked for and checks it against the certificate, together with the chain and the dates, before it returns.
        tls.write_all(b"hello from the client").unwrap();
        let mut buf = [0u8; 100];
        let n = tls.read(&mut buf).unwrap();
        Ok((tls.ssl().version_str().to_string(), String::from_utf8_lossy(&buf[..n]).to_string()))
    };
    let (version, reply) = connect("localhost", Some(&cert)).unwrap();
    println!("version: {}", if version == "TLSv1.3" { "TLS 1.3" } else { &version });
    println!("reply: {}", reply);
    // @end

    // @step refusals
    let refused = |server_name: &str, trusted: Option<&X509>| if connect(server_name, trusted).is_err() { "rejected" } else { "accepted" }; // @note Any certificate problem comes back as an error here: wrong name, unknown issuer, expired.
    println!("wrong name: {}", refused("wrong.example", Some(&cert))); // @note Same certificate, same key, but the name asked for is not in it.
    println!("unknown issuer: {}", refused("localhost", None)); // @note Nothing says to trust this certificate, so a self-made one is refused.
    // @end
}
