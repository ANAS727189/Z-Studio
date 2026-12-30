# Sharing

A share link holds a whole program, so anyone who opens it gets your code in their own editor.

## Make a link

Press **Share** in the editor. The link is copied, and you can paste it in a message. On a phone, the usual share menu opens instead.

The link holds three things:

- the code of the open file
- the language
- what is in the Standard Input box

It doesn't hold your other files, the output or your settings.

> [!WARNING]
> The input goes along with the code. Clear the Standard Input box first if there is something private in it.

## Open a link

The program opens in a new tab in the editor. Nothing you have open is replaced, and the program doesn't run until you press **Run Code**. If you had your own text in the input box, a message lets you put it back.

Changes you make stay with you. To send them back, make a new link.

## What happens to your code

The code is in the link itself, after the `#`:

```text
https://example.com/z-studio/code-editor#code=1.q1bKScxLL01M...
```

Browsers never send the part after `#` to a server. So Z Studio does not store your program, the link never expires, and it can't be changed or taken back. Whoever has the link has the code.

## Limits

| What | Limit |
|---|---|
| Code | 64 KB |
| Input | 64 KB |
| Length of a link | No limit here, but above 8,000 characters you get a warning, because some apps cut long links off |

A link that was cut off can't be opened, and the editor says so. Send the program as a file instead.

## How a link is made

1. The code, language and input are put into one piece of JSON text.
2. The text is compressed with Deflate, the method that zip files use.
3. The result is written with letters, digits, `-` and `_`, which are safe in a link. This is called Base64url.

The `1.` in front is the version of the format. If the format ever changes, old links can still be read.

The code for this is in `client/src/utils/share.ts`.
