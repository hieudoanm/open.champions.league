.PHONY: all build test run clean fmt clippy check release wasm ci

CARGO := cargo

all: build

build:
	$(CARGO) build

release:
	$(CARGO) build --release

test:
	$(CARGO) test

check:
	$(CARGO) check

fmt:
	$(CARGO) fmt

clippy:
	$(CARGO) clippy --all-targets -- -D warnings

clean:
	$(CARGO) clean

run:
	$(CARGO) run -p champions-cli

champions:
	$(CARGO) run -p champions-cli --

wasm:
	$(CARGO) build -p champions-wasm --release --target wasm32-unknown-unknown
	wasm-bindgen --target web --out-dir crates/champions-wasm/pkg target/wasm32-unknown-unknown/release/champions_wasm.wasm

ci: fmt clippy test build
