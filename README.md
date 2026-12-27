# Neighbrick

A pixel-art building that stands on your desktop, lives the way your computer does
and grows with the time you spend together.

Friends' buildings can stand next to yours, on a small street that you share. You
can knock on their doors and leave them gifts.
The plan is to grow that into a city where every building is a real computer.

![Seven pixel-art buildings on a street corner at dusk. Some have neon signs, factory chimneys, a café or climbing plants, and people walk along the pavement](docs/street.png)

## Download

**[Download for Windows](https://github.com/YazanSerhan-Dev/Neighbrick/releases/latest/download/Neighbrick-Setup.exe)**, open the file, and your building appears.

The app isn't signed yet, so Windows may say it protected your PC. If you
downloaded it from the link above, choose **More info**, then **Run anyway**. You
don't need administrator rights, and you can remove it in Windows Settings like any
other app.

New versions download by themselves. A sign above your building then asks you to
restart. If you choose **Later**, the update is installed the next time the app closes.

## Living with it

- **Click** the building to go inside. From there you can also try the other moods.
- **Drag** it anywhere, on any screen.
- **Scroll** on it to make it bigger or smaller.
- **Right-click** it, or the small building near the clock, to hide it, start it
  with Windows or quit.

Clicks on the empty space around it go to whatever is behind it. When a
full-screen app opens on the same screen, the building steps aside.

## It remembers

The building starts with five floors and grows with the hours you spend at your PC.
The first new floor takes about an hour and the last one about a year. It never
shrinks, and restarting your PC changes nothing.

What you do decides what else appears:

| You | Your building gets | And later |
| --- | --- | --- |
| Play games | An arcade, after 3 hours | A roof sign, after 40 |
| Stay up between midnight and five | A late-night café, after 3 hours | A moon sign, after 40 |
| Give the processor hard work | A workshop, after 2 hours | A second stack, after 30 |
| Take it easy | Climbing plants, after 10 hours | Full bloom, after 120 |

Residents move in as it grows. They stroll when you take it easy, hurry when the PC
works hard, dance when you play and go home when you leave. Then the cat takes over.

**Building** shows what comes next. You can also pick a colour there and take any
part down, for yourself and your neighbours.

## Go inside

Click your building and the front wall slides open. The residents take the lift to
the room for whatever you are using, and the lights go on there.

![A building with its front wall open. A lift on the left leads to a library, an arcade, a cinema and other rooms, with bunk beds at the top and a band playing in the cellar](docs/inside.png)

| You use | Room |
| --- | --- |
| A web browser | Library |
| Chats and calls | Radio station |
| Games | Arcade |
| Music apps, also in the background | Music cellar, where a band plays along |
| Documents and mail | Office |
| Coding tools | Laboratory |
| Video apps | Cinema |
| Drawing, photo and video editing | Art studio |

A room opens after 15 minutes and gets bigger after 8 and 50 hours. Everything in a web
browser counts for the library. The app knows the most common programs. The others have
no room yet, and you can add them to the list in
[`lib/windows-sensors.ps1`](lib/windows-sensors.ps1).

Under **Rooms** you can look a year ahead and tick the rooms that friends may visit.

## The room

Neighbrick has a second look. Right-click your building and choose **Look**, then
**Room**. You get a window with a house that is cut open: a corner for everyone on your
street, and a living room below that you share.

![A house cut open. At the top are four small rooms, each with a desk and different screens, and people at two of them. Below is a living room where the other two sit on the sofa and play a game on the TV. Speech bubbles hang above three of them](docs/room.webp)

Your corner has the screens you really have. Three screens on your desk are three screens
in the room, in the same order, turned the same way and about as big. A laptop is a laptop.
The walls have the colour of your building, and the clock tells your time.

| You use | In the room you |
| --- | --- |
| Games | Sit on the sofa and play |
| Video apps | Sit on the sofa and watch |
| Music apps | Dance |
| Coding tools, documents and mail | Type at your desk |
| Anything else | Sit at your desk |
| Nothing for ten minutes | Fall asleep at your desk |

The sofa has two seats and two people can dance. Whoever comes later stays at their desk.
When a friend's PC is off, the lights in their corner are off too.

### Chat

Type in the bar at the bottom left of the living room, or just start typing. What you say
appears in a bubble above your head, wherever you are in the house. The button next to
the bar opens what was said in the last seven days, and counts what you missed.

- Friends who look at their building instead of the room get your message as a sign above
  the roof. Everyone on the street can read everything. There are no private messages.
- If a friend's PC is off, they get your message when they come back, for up to 12 hours.
  If your internet is gone, your message waits until it is back.
- The free service that carries the messages allows 250 a day for each internet connection.
  Moods, knocks and "still here" need some of them, so about 140 are left for the chat on
  a quiet day. Lines that you type quickly after each other count as one. The room tells you when
  only a few are left.

### Who sees what

Friends see your screens and what you are doing only if you turn on **Show my screens and
what I'm doing** under **Street**. The room asks you once. What is on the screens in the
room is always made up, it only shows the kind of app.

Click your corner to go inside your building, or a friend's corner to visit them. Drag the
living room to move the window, and choose under **You in the room** who you want to be.

## Trips

Now and then two residents pack the van and drive off. After a few hours or days they
come back with something strange, and it gets a place in the museum under the roof.

![Four pixel-art scenes with the same van: camping by a lighthouse at night, on a road through a forest, by a snowed-in hut in the mountains, and in an empty city](docs/trips.png)

| Where | How long | On the map |
| --- | --- | --- |
| The sea | 2 hours | From the start |
| The old forest | 5 hours | From the start |
| The mountains | 12 hours | After 2 trips |
| The desert | A day | After 4 trips |
| The empty city | 2 days | After 6 trips |
| The place that isn't on the map | 3 days | Once they've found something everywhere else |

There are three things to find in each place, and they never bring the same one twice.
Under **Trips** you can see where they are and read what they write. You can also send
them off yourself, choose where they go next, or have them stay home until you say so.

The clock keeps running while your PC is off, but they only come home when you are
there to see it. Friends can visit your museum if you tick that box.

## When something is wrong

Trouble with your PC happens at your building too. Point at it to see what is going
on, or click it for help.

| At your building | On your PC |
| --- | --- |
| Fire, and a fire engine | The graphics card is at 85 °C or more, or Windows slows the processor down because of heat |
| Rubbish on the pavement | A disk is almost full. **See what's big** shows what takes up the space |
| Flickering lights, later candles | The battery is at 20%, later at 10% |
| Both roads closed | There's no internet |
| A crane with crates | Something big is downloading |

Graphics card temperatures work with NVIDIA cards only. Windows doesn't tell apps how
warm the processor is, only when it slows it down.

Neighbours never see any of this. You can try each event under **My PC**, or turn them
all off there.

## Your street

Click your building and open **Street**. Start a street and send the invite to
a friend, or paste an invite you were given. There is room for you and six
neighbours. Point at a building on your desktop to see whose it is.

Click a neighbour's building to knock on the door, to go inside, or to leave flowers, a
cake or a lantern. Someone from your building walks over, and gifts stay at the door for a
day. If your friend's PC is off, the visit waits for them for up to 12 hours.

When a friend closes the app or turns off their PC, their building goes dark. If
you want someone off your street, leave it, start a new one and invite the
others again.

## What it shows

| Your PC | Your building |
| --- | --- |
| Processor | Smoke from the chimney |
| Memory in use | How many windows are lit |
| Network traffic | Cars on the street |
| Hours you have spent at it | Number of floors |
| Local time | Daylight, sunset and night |

It also has a mood:

- **Calm:** not much is happening.
- **Busy:** the processor is working hard.
- **Gaming:** the app in front is using a lot of graphics power. This is a guess,
  so other heavy 3D apps can light the arcade sign too.
- **Asleep:** nobody has touched the PC for ten minutes.

It is made for Windows. Gaming, sleep, cars and stepping aside don't work on other
systems yet.

## Privacy

- Nothing about you or your PC leaves your computer until you start or join a street.
  The app's windows can never use the internet. Only two files can:
  [`lib/street.js`](lib/street.js) and [`desktop/updates.js`](desktop/updates.js).
- The app looks for a new version on GitHub every six hours. GitHub can see your
  internet address then, like any website you visit. You can turn this off under
  **My PC**.
- On a street, your neighbours see your mood, your number of floors, the parts and
  colour of your building, the name you typed, if any, and the rooms you opened to
  visitors. All rooms are closed at first, and so is the museum. Friends never see
  where your residents are or what they are called. What is sent is decided in
  `publicView` in [`lib/mood.js`](lib/mood.js) and `forNeighbours` in
  [`desktop/main.js`](desktop/main.js). **Look calm when I'm away** hides that you
  are away, but a PC that is off still goes dark.
- The floors and parts say something about you. Friends can work out roughly how many
  hours you have spent at the PC, and that you play games or stay up late. The exact
  hours are never sent, and you can take a part down under **Building**.
- An open room shows friends what kind of apps you use and, by its size, roughly how
  much. They don't see when you are in it, and nothing tells them about closed rooms.
- Friends see your screens and what kind of app you use only after you turn on **Show my
  screens and what I'm doing**. Then they get how many screens you have, how they stand and
  their size in steps of 128 pixels, whether it is a laptop, and one word like `lab` for any
  coding tool. That word is sent after you have used such an app for a while, not for every
  glance. It is never the name of an app, or anything that is on your screens. What is sent
  is decided in [`lib/desk.js`](lib/desk.js). Who you are in the room is sent if you chose
  somebody.
- Knocks, gifts and the chat can be seen by everyone on the street. What you type is sent
  when you press Enter, and nobody sees that you are typing.
- Messages are encrypted on your PC (AES-256-GCM) with a key made from the invite.
  They travel through [ntfy.sh](https://ntfy.sh), a free public message service. It
  can't read them, but it can see your internet address, and when messages are sent. It
  keeps them for 12 hours, still encrypted. All have the same size, except when you write a
  lot at once.
  Your neighbours can't see your address.
- Anyone who has the invite can join, read the street and pretend to be someone on
  it. Treat it like a key.
- App names are never saved, shown or sent, and window titles are never read. A small
  script, [`lib/windows-sensors.ps1`](lib/windows-sensors.ps1), looks at which app is in
  front and passes on only its room, such as `library` for any web browser. It also
  checks how much graphics power that app uses, whether it fills the screen, whether a
  music app is making sound, and how warm and how full your PC is. Besides the room, it
  passes on only numbers, true or false, and disk letters.
- Trouble with your PC is never sent to anyone. If you press **See what's big**,
  [`lib/windows-space.ps1`](lib/windows-space.ps1) adds up the sizes of your folders.
  You see their names in the window, and the app forgets them when you close it.
- Saved on your PC: where the building stands, how you set it up, a few totals of
  hours, some of them per room ([`lib/life.js`](lib/life.js)), the trips and what they
  brought home ([`lib/trips.js`](lib/trips.js)), and, encrypted by Windows, your
  street with what was said in the last seven days, at most 200 lines. The only other dates
  in there are the day your building started, when your residents leave and come back, and
  when your neighbours last sent something. Leaving the street deletes the chat from your PC, but
  not from your friends' PCs.

To use your own [ntfy server](https://docs.ntfy.sh/install/), set `STREET_RELAY` to
its `https://` address. Everyone on the street has to use the same one.

## Working on it

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm start
```

The people and places in the room are films made with the small 3D studio in
[`studio`](studio/README.md). You only need it to change how they look or move.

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
