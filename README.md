# Neighbrick

A pixel-art building that stands on your desktop and lives the way your computer
does.

Friends' buildings can stand next to yours, on a small street that you share.
The plan is to grow that into a city where every building is a real computer.

![Seven pixel-art buildings on a street corner at dusk, some with bright windows, smoke or neon lights](docs/street.png)

## Download

**[Download for Windows](https://github.com/YazanSerhan-Dev/Neighbrick/releases/latest/download/Neighbrick-Setup.exe)**, open the file, and your building appears.

The app isn't signed yet, so Windows may say it protected your PC. If you
downloaded it from the link above, choose **More info**, then **Run anyway**. You
don't need administrator rights, and you can remove it in Windows Settings like any
other app.

## Living with it

- **Click** the building to look closer and try the other moods.
- **Drag** it anywhere, on any screen.
- **Scroll** on it to make it bigger or smaller.
- **Right-click** it, or the small building near the clock, to hide it, start it
  with Windows or quit.

Clicks on the empty space around it go to whatever is behind it. When a
full-screen app opens on the same screen, the building steps aside.

## Your street

Click your building and open **My street**. Start a street and send the invite to
a friend, or paste an invite you were given. There is room for you and six
neighbours. Point at a building on your desktop to see whose it is.

When a friend closes the app or turns off their PC, their building goes dark. If
you want someone off your street, leave it, start a new one and invite the
others again.

## What it shows

| Your PC | Your building |
| --- | --- |
| Processor | Smoke from the chimney |
| Memory in use | How many windows are lit |
| Network traffic | Cars on the street |
| Time since the last restart | Number of floors |
| Local time | Daylight, sunset and night |

It also has a mood:

- **Calm:** not much is happening.
- **Busy:** the processor is working hard.
- **Gaming:** the app in front is using a lot of graphics power. This is a guess,
  so other heavy 3D apps can light the arcade sign too.
- **Asleep:** nobody has touched the PC for ten minutes.

It is made for Windows. Gaming, sleep, cars and stepping aside don't work on other
systems yet.

Windows' "fast startup" keeps the uptime counting through a normal shutdown, so
use Restart if you want to begin again with a small building.

## Privacy

- Until you start or join a street, nothing leaves your computer. The app's windows
  can never use the internet. Only [`lib/street.js`](lib/street.js) can.
- On a street, your neighbours see three things: your mood, your number of floors
  and the name you typed, if any. What is sent is decided in `publicView` in
  [`lib/mood.js`](lib/mood.js) and `forNeighbours` in
  [`desktop/main.js`](desktop/main.js). **Look calm when I'm away** hides that you
  are away, but a PC that is off still goes dark.
- Messages are encrypted on your PC (AES-256-GCM) with a key made from the invite.
  They travel through [ntfy.sh](https://ntfy.sh), a free public message service. It
  can't read them, but it can see your internet address, and when messages are sent.
  Your neighbours can't see your address.
- Anyone who has the invite can join, read the street and pretend to be someone on
  it. Treat it like a key.
- App names, window titles and files are never collected. A small script,
  [`lib/windows-sensors.ps1`](lib/windows-sensors.ps1), checks how much graphics
  power the front app uses and whether it fills the screen, and passes on only
  numbers and true or false.
- Saved on your PC: where the building stands, how you set it up and, encrypted by
  Windows, your street.

To use your own [ntfy server](https://docs.ntfy.sh/install/), set `STREET_RELAY` to
its `https://` address. Everyone on the street has to use the same one.

## Working on it

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm start
```

`npm run build` makes the installer in the `dist` folder. To run the tests:

```
npm test
```

After cloning, turn on the check that keeps private information out of commits:

```
git config core.hooksPath .githooks
```

To release a new version, run `npm version patch` and then `git push --follow-tags`.
GitHub tests it, builds the installer and puts it behind the download link.
