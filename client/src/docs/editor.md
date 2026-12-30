# The editor

The editor is where you write, run and save programs, all in one browser tab.

Open it at [/z-studio/code-editor](/z-studio/code-editor). You don't need an account.

## Run a program

Press **Run Code**. On small screens the button says **Run**. The output appears in the box on the right, also while the program is still running. Below it you see how long the program took.

While a Z-- program runs, the button turns into **Stop**. It ends the program at once. A program that runs for 60 seconds is stopped for you.

The two buttons at the top of the output box copy the output or download it as `output.txt`.

## Give it input

Type what the program should read in the **Standard Input** box, before you run it. A Z-- program that needs more than that waits, and you type at the end of the output. See [Input and output](/docs/input-and-output#where-input-comes-from).

## See mistakes while you type

In Z-- programs, mistakes are underlined in red a moment after you stop typing. Hold the mouse over one to read the message.

The bar below the code counts the problems. Click it, or press F8 in the code, to go to the next one. [Errors](/docs/errors) explains the messages.

The other languages have colors but no underlining. You see their mistakes when you run them.

## Work with files

Each tab above the code is a file.

| To | Do this |
|---|---|
| Make a new file | Click **+** after the last tab. It gets the current language |
| Rename a file | Double-click its name, or select it and press F2. Enter saves the name and Escape cancels |
| Close a file | Click the cross on its tab |
| See all files in a list | Click **Explorer**, on wider screens |

Every file is a program of its own. A Z-- program can't use code from another file.

> [!WARNING]
> Closing a tab deletes the file. There is no way to get it back.

## Change the language

Choose a language in the bar above the code. If you already have a file in that language, it opens. If not, you get a new file with a small example. Code you wrote is never replaced. See [Other languages](/docs/other-languages).

## Saving

Your files, the input and the settings are kept in this browser on this computer. They are still there when you reload the page or come back tomorrow. They are not sent anywhere, so you won't see them in another browser, and clearing the site's data deletes them.

Auto-save is on at first, and every change is kept. On wide screens you can switch it off with **Auto-save**. Changes then wait until you press Ctrl+S (Cmd+S on a Mac), and a dot on the tab shows that there are some.

To keep a program somewhere safe, copy it to a file or make a [share link](/docs/sharing).

## Open an example

**Examples** has twelve Z-- programs, from a greeting to a fractal. Each opens in a new tab. If an example reads input, some is filled in for you, unless you have your own there. They are also on the [Examples](/docs/examples) page.

## Settings

Click the gear at the top right.

| Setting | What it does |
|---|---|
| **Copy Code** | Copies the open file |
| **Reset Code** | Replaces the open file with the small program that a new file starts with |
| **Minimap** | Shows a small overview of the file at the side |
| **Word Wrap** | Breaks long lines to fit the window |
| **Line Numbers** | Shows or hides the line numbers |
| **Font Size** | From 10 to 24 |
| **Editor Theme** | The colors of the code. Eleven themes: Z Studio (the default), Dracula, Dark, Light, High Contrast, Monokai, Solarized Dark and Light, GitHub Dark and Light, and Night Owl |

## Keyboard shortcuts

| Keys | Where | What they do |
|---|---|---|
| Ctrl+S, Cmd+S | Code | Save |
| F8 | Code | Go to the next problem |
| F2 | File name | Rename |
| Enter | Program input | Send the line |
| Ctrl+D | Program input | End the input |

The code area is Monaco, the editor inside VS Code, so most shortcuts you know from there work too. Press F1 in the code to see them all.

## Next steps

- [Compiler panel](/docs/compiler-panel) shows what the compiler makes of your program.
- [Sharing](/docs/sharing) turns a program into a link.
