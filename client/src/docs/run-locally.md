# Run it locally

Download Z Studio and run the editor, the server and the tests on your own computer.

## What you need

| Program | Version | Needed for |
|---|---|---|
| Git | any | Downloading the code |
| Node.js, with npm | 22.12 or newer | The editor and the compiler |
| Go | 1.22 or newer | The server, for languages other than Z-- |
| LLVM, for the `lli` command | 14 or newer | Some compiler tests and the server's own Z-- endpoint |

To write and run Z-- programs you need only Git and Node.js.

## Start the editor

```bash title="Terminal"
git clone https://github.com/ANAS727189/Z-Studio.git
cd Z-Studio/client
npm install
npm run dev
```

Open `http://localhost:5173`. Z-- programs run now, because they run in the browser.

## Start the server

The server runs the other languages. First tell the editor where the server is, by creating a file `client/.env`:

```bash title="client/.env"
VITE_API_BASE_URL=http://localhost:3000
```

Restart `npm run dev` after you change it. Then start the server in a second terminal:

```bash title="Terminal"
cd Z-Studio/server
go run ./src/main.go
```

It listens on port 3000. To check that it is up:

```bash title="Terminal"
curl http://localhost:3000/health-123
```

It answers `{"status":"ok"}`.

## Set up the other languages

The server passes the other languages on to [Judge0](https://judge0.com), a service that runs code in many languages. Set these variables in `server/.env` or in the environment:

| Variable | What it is |
|---|---|
| `JUDGE0_BASE_URI` | Address of the Judge0 API, with `https://` or `http://` in front. Always needed |
| `RAPID_API_KEY` | Your RapidAPI key. Only for Judge0 on RapidAPI |
| `RAPID_API_URI` | The RapidAPI host name, without `https://`. Only for Judge0 on RapidAPI |

> [!WARNING]
> Keep keys in `server/.env` and never commit that file. Don't put them in `client/.env`: everything there that starts with `VITE_` ends up in the page, where anyone can read it.

Without `JUDGE0_BASE_URI` the server still starts, and running one of these languages says that it is not set up. [Server](/docs/server#settings) lists the other settings.

## Compile from the command line

The compiler also works without the editor. It writes a C file and an LLVM IR file:

```bash title="Terminal"
cd Z-Studio/Compiler
node src/index.js test-code/test-10.z-- /tmp/first
```

```text
C code generated to /tmp/first.c
LLVM IR code written to /tmp/first.ll
```

Run either of them:

```bash title="Terminal"
lli /tmp/first.ll

cc /tmp/first.c -o /tmp/first -lm
/tmp/first
```

If the program has a mistake, the compiler prints it and writes nothing.

## Run the tests

```bash title="Terminal"
cd Z-Studio/Compiler
npm install
npx vitest run
```

The tests compile hundreds of programs and compare what the backends print. Tests that need `lli` or `cc` are skipped when you don't have them, except for a few that need `lli` and fail without it.

For the server and the editor:

```bash title="Terminal"
cd Z-Studio/server
go test ./...

cd ../client
npm run lint
npm run build
```

`npm run build` checks the types and puts the finished site in `client/dist`.

## Use Docker

With Docker, and Docker Compose 2.24 or newer, you need neither Node.js nor Go on your computer:

```bash title="Terminal"
cd Z-Studio
docker compose up --build
```

Then open `http://localhost:3000`. Here the editor is on port 3000 and the server on port 7000. Docker Compose reads the Judge0 settings from `server/.env` if the file exists.

## Next steps

- [Project structure](/docs/project-structure) shows where everything is.
- [How the compiler works](/docs/compiler) explains the part you are most likely to change.
