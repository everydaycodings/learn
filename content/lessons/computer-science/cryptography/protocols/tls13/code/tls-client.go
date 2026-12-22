// A real TLS 1.3 client with certificate checking switched on, talking to a server on this computer (127.0.0.1), so no network is needed.
// Standard library only, including the one-day test certificate. Run with: go run tls-client.go
package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"fmt"
	"io"
	"math/big"
	"time"
)

func main() {
	// @step certificate
	key, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	template := &x509.Certificate{
		SerialNumber: big.NewInt(1),
		Subject:      pkix.Name{CommonName: "localhost"},
		NotBefore:    time.Now().Add(-5 * time.Minute),
		NotAfter:     time.Now().Add(24 * time.Hour),
		DNSNames:     []string{"localhost"}, // @note The one name this certificate is good for. Clients match the name they wanted against this list.
		KeyUsage:     x509.KeyUsageDigitalSignature,
		ExtKeyUsage:  []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},
	}
	der, _ := x509.CreateCertificate(rand.Reader, template, template, &key.PublicKey, key) // @note Template is both subject and issuer: the certificate vouches for itself. Only a client told to trust this exact certificate will accept it.
	cert, _ := x509.ParseCertificate(der)
	// @end

	// @step server
	listener, _ := tls.Listen("tcp", "127.0.0.1:0", &tls.Config{ // @note Port 0 means "any free port". Only this computer can connect to 127.0.0.1.
		Certificates: []tls.Certificate{{Certificate: [][]byte{der}, PrivateKey: key}},
		MinVersion:   tls.VersionTLS13, // @note The server only speaks TLS 1.3.
	})
	go func() {
		for {
			conn, err := listener.Accept()
			if err != nil {
				return
			}
			buf := make([]byte, 100)
			if n, err := conn.Read(buf); err == nil { // the handshake happens inside the first Read
				conn.Write(append([]byte("echo "), buf[:n]...))
			}
			conn.Close()
		}
	}()
	// @end

	// @step client
	connect := func(serverName string, roots *x509.CertPool) (uint16, string, error) {
		conn, err := tls.Dial("tcp", listener.Addr().String(), &tls.Config{
			RootCAs:    roots,      // @note The certificates this client trusts. With nil it uses the system's roots instead.
			ServerName: serverName, // @note The name the user asked for. The library checks it against the certificate.
			MinVersion: tls.VersionTLS13,
		}) // @note Dial runs the whole handshake and checks the certificate chain, the dates and the name before it returns. Verification is on unless you set InsecureSkipVerify.
		if err != nil {
			return 0, "", err
		}
		defer conn.Close()
		conn.Write([]byte("hello from the client"))
		buf := make([]byte, 100)
		n, _ := io.ReadAtLeast(conn, buf, 1)
		return conn.ConnectionState().Version, string(buf[:n]), nil
	}
	pool := x509.NewCertPool()
	pool.AddCert(cert)
	version, reply, _ := connect("localhost", pool)
	fmt.Println("version:", map[bool]string{true: "TLS 1.3", false: "other"}[version == tls.VersionTLS13])
	fmt.Println("reply:", reply)
	// @end

	// @step refusals
	refused := func(serverName string, roots *x509.CertPool) string {
		if _, _, err := connect(serverName, roots); err != nil { // @note Any certificate problem comes back as an error here: wrong name, unknown issuer, expired.
			return "rejected"
		}
		return "accepted"
	}
	fmt.Println("wrong name:", refused("wrong.example", pool))       // @note Same certificate, same key, but the name asked for is not in it.
	fmt.Println("unknown issuer:", refused("localhost", nil)) // @note Nothing says to trust this certificate, so a self-made one is refused.
	// @end
}
