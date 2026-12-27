# Neighbrick

A pixel-art building that stands on your desktop, lives the way your computer does
and grows with the time you spend together.

Friends' buildings can stand next to yours, on a small street that you share. You
can knock on their doors and leave them gifts. Or go there yourself: walk down your
street, drive a car with your friends, visit them at home and slap them.
The plan is to grow that into a city where every building is a real computer.

![Seven pixel-art buildings on a street corner at dusk. Some have neon signs, factory chimneys, a café or climbing plants, and people walk along the pavement](docs/street.png)

## Download

**[Download for Windows](https://github.com/YazanSerhan-Dev/Neighbrick/releases/latest/download/Neighbrick-Setup.exe)**, open the file, and choose what you want to see:

| | |
| --- | --- |
| **Buildings** | A small building in the corner of your screen, with your friends' buildings next to it |
| **Rooms** | A window with [everyone at their desk](#the-room) and a living room to meet in |
| **Play** | [Your street](#play) in 3D, with you on it |

The app starts with what you chose last time. The same three buttons are always at the top
of its window, so you can switch whenever you like.

The app isn't signed yet, so Windows may say it protected your PC. If you
downloaded it from the link above, choose **More info**, then **Run anyway**. You
don't need administrator rights, and you can remove it in Windows Settings like any
other app.

New versions download by themselves. A sign above your building then asks you to
restart. If you choose **Later**, the update is installed the next time the app closes.

## Living with it

- **Click** the building to open its window and go inside. There you can also try the other moods.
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
| A web browser | Library. A video in it counts for the cinema, a call for the radio station |
| Chats and calls | Radio station |
| Games | Arcade |
| Music apps, also in the background | Music cellar, where a band plays along |
| Documents and mail | Office |
| Coding tools | Laboratory |
| Video apps | Cinema |
| Drawing, photo and video editing | Art studio |

A room opens after 15 minutes and gets bigger after 8 and 50 hours. The app knows the most
common programs, and the games that Windows knows. The others have no room yet, and you can
add them to the list in [`lib/windows-sensors.ps1`](lib/windows-sensors.ps1).

Under **Inside** you can look a year ahead and tick the rooms that friends may visit.

## The room

Press **Rooms** at the top of the window. You get another one with a house that is cut open: a corner for everyone on your
street, and a living room below that you share.

![A house cut open. At the top are small rooms, each with a desk and different screens, and people at two of the desks. Below is a living room: two people sit on the sofa and play a game on the TV, one leans at the window with a phone, and one sits in the armchair with a laptop. Small microphones next to the names say who can be heard, and the name of whoever talks is lit. Speech bubbles hang above three of them. Shelves on the walls hold rare things, like a small lighthouse and a golden arcade machine](docs/room.webp)

Your corner has the screens you really have. Three screens on your desk are three screens
in the room, in the same order, turned the same way and about as big. A laptop is a laptop.
Each one shows the kind of app that is really on it: a game here, a chat there. The walls
have the colour of your building, and the clock tells your time.

| You use | In the room you |
| --- | --- |
| Games | Sit on the sofa and play |
| Video apps, or a video in your browser | Sit on the sofa and watch |
| Music apps | Dance |
| Coding tools, documents and mail | Type at your desk |
| Anything else | Sit at your desk |
| Nothing for ten minutes, unless a video plays | Fall asleep at your desk |

It has to last for about 20 seconds, so nobody runs around for a glance at a message.
Looking through your games in Steam isn't playing yet. A friend's PC says at once when
they come over to the living room, and other changes every two minutes at most.

The sofa has two seats and two people can dance. Whoever comes later stays at their desk.
When a friend's PC is off, the lights in their corner are off too.

### Hang out

Press **Hang out** at the bottom of the living room, and you get up from your desk and join
the others there. There is a place for all seven of you: on the sofa, in the armchair, at
the window, by the record player and on the rug. You still do there what you do on your PC:
with a laptop on your knees if you code, write or draw, with your phone if you chat or
browse, and otherwise you just talk. Your friends see you come in a few seconds later.
**Back to my desk** takes you back, and so does closing the room. You find that button also
when a game, a video or music brought you to the living room. Then you stay at your desk until
that is over. After ten minutes without touching the PC you go and sleep at your desk, unless
friends are talking to you.

### Voice

While you hang out you can really talk. Press the microphone next to **Back to my desk**.
The first time, the app tells you what that means and asks if you want it. After that you
hear your friends as soon as you come over, each from the side where they are in the room.
The name of whoever talks lights up.

- Your microphone is off when you come over, and only on while its button is lit. It turns
  itself off when you go back to your desk, close the room, lock the screen or let the PC
  sleep. The menu near the clock can turn it off too.
- A crossed-out microphone next to a name means that they hear you, but theirs is off. A
  crossed-out speaker means that they can't hear you: they haven't turned voice on, have an
  older version, or their PC can't be reached.
- Voices go straight from PC to PC. Some internet connections don't allow that, often mobile
  ones and those of schools and companies. Then the room tells you who you can't talk to.
- Headphones sound best.
- To stop hearing each other, untick **Hear each other in the living room** under **Street**.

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
what I'm doing** under **Street**. The room asks you once. The pictures on the screens in
the room are always made up. They show the kind of app, never what is really in it.

Click your corner to go inside your building, or a friend's corner to visit them. Drag the
living room to move the window, and choose under **You in the room** who you want to be.

## Play

Press **Play**, and you stand in the living room yourself. Go out of the front door, and you are
on your street. Everybody has a building there, as tall and in the same colour as on the
desktop, with smoke and lights that show how busy their PC is. Behind its door is their room, with
their real screens on the desk. The sun follows your clock, so in the evening the lamps go on.

![Four pictures from the street: somebody drives past in a red convertible, two friends in the same car, somebody on a skateboard on top of a ramp, and the street at night with lit windows and somebody who waves in front of a small house](docs/outside.webp)

![Four pictures from the game: a slap in the living room with stars around somebody's head, somebody at the desk in their own room, somebody in a green dragon suit in front of the wardrobe with clothes to choose from, and an arcade machine with a list of best scores](docs/play.webp)

| Key | What it does |
| --- | --- |
| W A S D, Shift, Space | Walk, run, jump |
| Mouse | Look around |
| Click | Slap whoever is in front of you, or throw what you hold |
| E | Use what you look at: cars, bikes, lamps, the TV, the record player, the bell, doors, seats, pillows, popcorn, the cat |
| B | Get on your skateboard, or put it away |
| F5 or C | Change between your own eyes, from behind and from the front |
| G, or 1 to 8 | Wave, dance, floss, cheer, laugh, point, sit on the floor, fall asleep |
| Tab | Who is here, and how long a message takes to them and back |
| Enter | Write something. It is the same chat as in the room |
| V | Microphone on and off |
| Q | Put something down |
| F11, Escape | Full screen, menu |

- **Getting around:** you can walk, or skate, ride or drive. Everybody has a skateboard: look where
  you want to go, W pushes, S brakes and Space jumps. There are ramps for it on the corner. The bikes
  take one friend on the back. The two cars take four people: whoever gets in first drives,
  and Space is the handbrake. Click to honk or ring. Watch out, a car can knock you over.
- **Clothes** are in the wardrobe at the back of the living room. Most of them are free. Six belong to the
  [rare things](#rare-things), like a dragon suit and a golden crown, and you have to finish
  those first. They only show in the game: the people in **Rooms** are films.
- **Your door** is up to you: open, closed, or friends have to knock. When somebody knocks,
  press O to let them in. Nobody can be locked in.
- **The arcade machine** has three small games, and a list with the best scores on your street.
- Playing Neighbrick counts as gaming, like any other game.
- **The living room** belongs to everyone, and anybody can open and close its front door.
- Friends who aren't playing sit in their room, or in the living room if they hang out there.
  You can visit them, but not slap them.
- If your graphics card has a hard time, the picture gets a little less sharp by itself. Under
  **Picture and sound** in the menu you can choose that yourself.

There is no game server. The PCs of friends who play talk straight to each other, so the first
time the app tells you what that means and asks if you want it. If you say no, you can still
look around alone. Everyone needs a version with the street, 0.12.0 or newer, to meet in it. Some internet connections don't allow it, often mobile ones and those of
schools and companies. Then the list behind Tab says so.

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

## Rare things

Five things can't be found by luck. You get them by keeping at it, and they take weeks:

<img src="public/room/rare.webp" width="480" alt="A cabinet with the five rare things in every state: a lighthouse that starts as a stump, an arcade machine that goes from raw wood to gold, a star machine, a dragon that hatches from an egg, and a bell made of two halves">

| Rare thing | What you have to do |
| --- | --- |
| Lighthouse | Bring home everything from the sea, send your residents back for five broken pieces, then repair it in 10 calm hours |
| Golden arcade machine | Play for 100 hours. Every 25 hours, another part gets built |
| Star machine | Bring home the northern lights, the hourglass and the fallen star, then code, write, draw or let your PC work hard for 30 hours |
| Dragon | Bring home everything from the place that isn't on the map, and be at your PC on 30 different days until the egg hatches |
| Twin bell | You find one half in the empty city and a friend finds the other. Then hang out together for 5 hours |

**Rare** shows how far you are. One day counts for only two or three hours, so sitting up
all night doesn't help, and a day off takes nothing away.

Whatever you have so far stands on the shelf in your corner of the room. A finished thing
also gets a place on the shelf in the living room, and one on your roof or in front of your
door. The bell rings when a friend who has it too comes online, and you see a sign.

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
- **Gaming:** a game is in front, or an unknown app that uses a lot of graphics power. That
  is a guess, so other heavy 3D apps can light the arcade sign too.
- **Asleep:** nobody has touched the PC for ten minutes, and no video is playing.

It is made for Windows. Gaming, sleep, cars and stepping aside don't work on other
systems yet.

## Privacy

- Nothing about you or your PC leaves your computer until you start or join a street.
  The app's windows can't load anything from the internet. Only two files can use it,
  [`lib/street.js`](lib/street.js) and [`desktop/updates.js`](desktop/updates.js), and, if
  you turn on voice or play together, [`public/voice.js`](public/voice.js).
- The app looks for a new version on GitHub every six hours. GitHub can see your
  internet address then, like any website you visit. You can turn this off under
  **My PC**.
- On a street, your neighbours see your mood, whether you are away, your
  number of floors, the parts and colour of your building, the name you typed, if any, and
  the rooms you opened to visitors. All rooms are closed at first, and so is the museum. Friends never see
  where your residents are or what they are called. What is sent is decided in
  `publicView` in [`lib/mood.js`](lib/mood.js) and `forNeighbours` in
  [`desktop/main.js`](desktop/main.js). **Look calm when I'm away** hides that you
  are away, but a PC that is off still goes dark.
- The floors and parts say something about you. Friends can work out roughly how many
  hours you have spent at the PC, and that you play games or stay up late. The exact
  hours are never sent, and you can take a part down under **Building**.
- Friends also see your rare things and how far they are built, like an arcade machine that is
  half done after 50 hours of games. The hours themselves are never sent, and you can take
  each thing down under **Rare**.
- An open room shows friends what kind of apps you use and, by its size, roughly how
  much. They don't see when you are in it, and nothing tells them about closed rooms.
- Friends see your screens and what kind of app you use only after you turn on **Show my
  screens and what I'm doing**. Then they get how many screens you have, how they stand and
  their size in steps of 128 pixels, whether it is a laptop, one word like `lab` for any
  coding tool that you use, and the same for the app on each screen. That is sent after an
  app was there for a while, not for every glance. It is never the name of an app, or
  anything that is in it. What is sent is decided in [`lib/desk.js`](lib/desk.js). Who you
  are in the room is sent if you chose somebody, and also that you hang out or went back to
  your desk when you press those buttons, and whether you can hear the others.
- Knocks, gifts and the chat can be seen by everyone on the street. What you type is sent
  when you press Enter, and nobody sees that you are typing.
- Messages are encrypted on your PC (AES-256-GCM) with a key made from the invite.
  They travel through [ntfy.sh](https://ntfy.sh), a free public message service. It
  can't read them, but it can see your internet address, and when messages are sent. It
  keeps them for 12 hours, still encrypted. All have the same size, except when you write a
  lot at once. Your neighbours can't see your address, unless you turn on voice or play
  together.
- Voice is off until you turn it on. While you hang out with it, your PC connects straight to
  the PCs of the friends who are there and have it on too, so they can find out your internet
  address, and you theirs. An address says roughly where you live and who your internet
  provider is. To connect, each PC asks a public server of Cloudflare for its own address, so
  Cloudflare sees that address too. The addresses travel encrypted over the street, like
  everything else.
- Playing together works the same way, and is off until you say yes. While the game is open
  after that, your PC connects to those of all friends who play, hang out with voice on, or
  do so later. They get where you are and what you do in the game, what you wear, how you
  set your door and your best scores. What they can send is checked in
  [`lib/together.js`](lib/together.js). When you leave the game, the connections close.
- What you say is encrypted from PC to PC. It is never recorded, and never passes through a
  server. The app can use the microphone only in the living room and in the game, and only
  after you turn it on there. Friends see whether it is on.
- Friends on your street also get your clothes and how you set your door when you don't play,
  so your room looks right when they visit it. What you wear is a code of 21 letters
  ([`lib/outfit.js`](lib/outfit.js)).
- Anyone who has the invite can join, read the street, listen in the living room, play and pretend
  to be someone on it. You always see who is there. Treat the invite like a key.
- App names are never saved, shown or sent, and window titles are never read. A small
  script, [`lib/windows-sensors.ps1`](lib/windows-sensors.ps1), looks at which app is in
  front and which one is on each screen, and passes on only their rooms, such as `library`
  for a web browser. It also checks how much graphics power the app in front uses, whether
  it fills the screen, and how warm and how full your PC is. To tell a video from a page and
  a call from a chat, it looks at which apps are making sound, showing a film or using the
  microphone. It never listens, and never looks at the page. Besides the rooms, it passes on
  only numbers, true or false, and disk letters.
- Trouble with your PC is never sent to anyone. If you press **See what's big**,
  [`lib/windows-space.ps1`](lib/windows-space.ps1) adds up the sizes of your folders.
  You see their names in the window, and the app forgets them when you close it.
- Saved on your PC: where the building stands, how you set it up, a few totals of
  hours, some of them per room ([`lib/life.js`](lib/life.js)), the trips and what they
  brought home ([`lib/trips.js`](lib/trips.js)), how far you are with the rare things
  ([`lib/rare.js`](lib/rare.js)), your clothes, your best scores and those of your friends,
  and, encrypted by Windows, your street with what was said in
  the last seven days, at most 200 lines. The only other dates in there are the day your
  building started, the last day you used it, when your residents leave and come back, and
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
[`studio`](studio/README.md). It also makes the house and the clothes for the game, which draws
them live with WebGL 2 ([`public/game`](public/game)). You only need the studio to change how
things look or move.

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
