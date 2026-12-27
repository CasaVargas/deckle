# Keyring 3.6.3

Source, readme and licenses copied from the crates.io archive
with SHA-256 `eebcc3aff044e5944a8fbaf69eb277d11986064cba30c468730e8b9909fb551c`.
Only two trailing spaces on each of two doc comments were trimmed.
Compare Cargo.toml with Cargo.toml.orig. The local manifest omits examples,
development dependencies and the unused asynchronous Secret Service stack.
The upstream crypto-rust feature brings the optional async stack into
Cargo.lock, including zbus 4 (RUSTSEC-2026-0724), even on a sync-only build.

Keep **both** sync-secret-service and crypto-rust enabled on Unix.
Keyring itself uses the latter to select EncryptionType::Dh.
The native macOS and Windows providers are unchanged. Remove this patch
when the upstream dependency graph can keep encrypted sessions without
resolving affected zbus versions.
