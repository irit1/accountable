"""Run Uvicorn with an owned stdin pipe so the launcher can stop it portably."""

import argparse
import sys
from threading import Thread

import uvicorn


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, required=True)
    args = parser.parse_args()
    server = uvicorn.Server(uvicorn.Config("accountable.main:app", host="127.0.0.1", port=args.port))

    def stop_on_input():
        # The parent closes its pipe on shutdown, even if it exits unexpectedly.
        sys.stdin.readline()
        server.should_exit = True

    Thread(target=stop_on_input, daemon=True).start()
    server.run()


if __name__ == "__main__":
    main()
