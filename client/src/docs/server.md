# Server

The server is a small Go program that runs the other languages through Judge0, and Z-- for programs that ask over the API.

![A Z-- request goes to a controller, the compiler and lli. A request for another language goes to a controller and the Judge0 API](/server-structure.svg)

The editor uses it only for [other languages](/docs/other-languages). Z-- programs from the editor [run in the browser](/docs/running-in-the-browser).

## Routes

| Method and path | What it does |
|---|---|
| `POST /api/zlang/compile` | Compiles and runs a Z-- program |
| `POST /api/judge0/compile` | Runs a program in another language |
| `GET /api/judge0/system-info` | Shows details about the Judge0 service |
| `GET /health-123` | Answers `{"status":"ok"}` when the server is up |

All answers are JSON.

## Run a Z-- program

Send the code, and the input if there is any:

```bash title="Terminal"
curl http://localhost:3000/api/zlang/compile \
  -H 'Content-Type: application/json' \
  -d '{"code": "start\n  let n\n  input(n)\n  print(n * 2)\nend", "stdin": "21"}'
```

```json
{
  "success": true,
  "programOutput": "42\n",
  "time": 0.05
}
```

`time` is in seconds. If something is wrong, the status is 400, and `programOutput` has what was printed before the error:

```json
{
  "success": false,
  "error": "Error at line 2, column 9: Undefined variable: x",
  "programOutput": ""
}
```

What the server does:

1. It writes the code to a new temporary folder.
2. It runs the compiler with Node.js, which makes a file with LLVM IR.
3. It runs that file with `lli`, a tool of LLVM that runs IR directly.
4. It sends back the output and deletes the folder.

## Run another language

```bash title="Terminal"
curl http://localhost:3000/api/judge0/compile \
  -H 'Content-Type: application/json' \
  -d '{"language_id": 109, "source_code": "print(6 * 7)", "stdin": ""}'
```

`language_id` is the number Judge0 uses for a language. These are the ones the editor sends:

| Language | Number |
|---|---|
| C | 104 |
| C++ | 105 |
| Java | 91 |
| Python | 109 |
| JavaScript | 102 |
| Go | 107 |
| Rust | 108 |

The answer of Judge0 is in `output`. The server adds the key for Judge0 to the request, so the key never reaches the browser.

If no Judge0 service is set up, the status is 501 and `error` says that this language is not set up on this server.

## Limits on programs

A Z-- program on the server comes from a stranger, so it gets little:

| What | Limit |
|---|---|
| Time, for compiling and running | 10 seconds |
| Memory | 512 MB, together with `lli` |
| Output | 1 MB. The rest is dropped |
| Code and input | 64 KB each |
| Programs at the same time | 3. Others wait |

The program also starts without any of the server's environment variables, so it can't read the keys.

## Limits on requests

Each address can make 10 requests a minute for Z-- and 10 for Judge0. After that the answer is status 429 until the minute is over. The server also sends no more than two requests a second to Judge0, and lets the others wait.

## Settings

The server reads these from the environment or from a file `.env` in the folder where it starts. The environment wins.

| Variable | Default | What it is |
|---|---|---|
| `PORT` | 3000 | The port it listens on |
| `JUDGE0_BASE_URI` | None | Address of the Judge0 API |
| `RAPID_API_KEY` | None | Key for Judge0 on RapidAPI |
| `RAPID_API_URI` | None | Host name of Judge0 on RapidAPI |
| `COMPILER_PATH` | Found by itself | Path of `Compiler/src/index.js` |
| `CORS_ORIGIN` | `*` | Which website may use the server. `*` means all |
| `CLIENT_IP_HEADER` | None | Header with the visitor's address, if a proxy in front of the server sets one |
| `WINDOW_MS` | 60000 | Length of the window for counting requests, in milliseconds |
| `MAX_WINDOW_MS` | 10 | Requests one address can make in that window |
| `MAX_REQUESTS` | 2 | Requests to Judge0 in each period |
| `MAX_MILLISECONDS` | 1000 | Length of that period |
| `MAX_RPS` | 2 | Requests to Judge0 in one second |

> [!WARNING]
> Set `CLIENT_IP_HEADER` only if a proxy always overwrites that header. If visitors can set it themselves, they can get around the limit on requests.

On Render, a hosting service, `CLIENT_IP_HEADER` is `CF-Connecting-IP` by default.

## Where the code is

| Folder in `server/src` | What is in it |
|---|---|
| `routes` | Which path goes to which controller |
| `controllers` | Read a request and write the answer |
| `schema` | Check that a request is complete and not too long |
| `services` | Run programs, call Judge0, count requests |
| `middlewares` | What happens around every request: logging, headers, limits |
| `config` | Reads the settings |
| `app` | Puts all of it together |

It uses only the standard library of Go. To start it yourself, see [Run it locally](/docs/run-locally#start-the-server).
