// Made by tools/make_rooms.mjs from Content/Rooms
export const HAND = {
 "helping_hand": {
  "text": "# A toy can be a step. Units are tiles; boxes are x y width height. All words: docs/ROOMS.md\nname Helping Hand\nbounds 0 -2 24 9\nspawn 1.5 0\nspawn 2.5 0\nspawn 3.5 0\nspawn 4.5 0\nspawn 5.5 0\nspawn 6.5 0\nspawn 7.5 0\nspawn 8.5 0\nterrain 0 -2 24 2\nterrain 11 2 5 0.5\nmat 9 0 2\nitem 13.2 2.7 0.6 0.6\nexit 20.75 0 1.5 2.2\ncog 5 2.5\ncog 14.7 4.6\ncog 18.5 2.5\n",
  "tip": "One of you is the step."
 },
 "head_ride": {
  "text": "# Ride a teammate and line up the jump. Units are tiles; boxes are x y width height. All words: docs/ROOMS.md\nname Head Ride\nbounds 0 -2 29 9\nspawn 1.5 0\nspawn 2.5 0\nspawn 3.5 0\nspawn 4.5 0\nspawn 5.5 0\nspawn 6.5 0\nspawn 7.5 0\nspawn 8.5 0\nterrain 0 -2 29 2\nterrain 9 0 2 0.9\nmat 11 0 7\nplate 16.375 0 1.25 0.2 item\nitem 16.7 3.35 0.6 0.6\nexit 25.25 0 1.5 2.2\ncog 4 2.5\ncog 13 2.5\ncog 22 2.5\n",
  "tip": "Carry your friend under the prize. Stop, then jump."
 },
 "keep_it_open": {
  "text": "# Hold the pad for somebody. Units are tiles; boxes are x y width height. All words: docs/ROOMS.md\nname Keep It Open\nbounds 0 -2 29 9\nspawn 1.5 0\nspawn 2.5 0\nspawn 3.5 0\nspawn 4.5 0\nspawn 5.5 0\nspawn 6.5 0\nspawn 7.5 0\nspawn 8.5 0\nterrain 0 -2 29 2\nterrain 17.75 4 11.25 3\nterrain 21 0 1.25 0.75\ngate spring 17.75 0 0.5 4 0 4 16 0.2\nplate 13.375 0 1.25 0.2 spring\nitem 25.7 0.2 0.6 0.6\nexit 9.75 0 1.5 2.2\ncog 3 2.5\ncog 19.5 1.4\ncog 24 2.5\n",
  "tip": "Hold the pad. Your friend runs."
 },
 "group_jump": {
  "text": "# Jump on the same beat. Units are tiles; boxes are x y width height. All words: docs/ROOMS.md\nname Group Jump\nbounds 0 -3 34 12\nspawn 1.5 0\nspawn 2.5 0\nspawn 3.5 0\nspawn 4.5 0\nspawn 5.5 0\nspawn 6.5 0\nspawn 7.5 0\nspawn 8.5 0\nterrain 0 -3 11 3\n# solid below the upper bank, so nobody can walk off the raft into nothing\nterrain 19 -3 15 6.6\nterrain 11 -3 8 1.5\nterrain 11 -1.5 1 0.5\nterrain 12 -1.5 1 0.25\nraft raft 11 -0.5 8 0.5 6 0.6 1.8\ngate dock 18.75 3.6 0.5 5.4 0 5.4 16 0.2\nrafttop dock\nrecall 8.875 0 1.25 0.2\narm 20.6 3.6 0.8 1.0\nitem 26.7 3.8 0.6 0.6\nexit 30.75 3.6 1.5 2.2\ncog 3 2.5\ncog 23 5.8\ncog 28.5 6.1\n",
  "tip": "Jump on the same beat!"
 },
 "dont_pull_yet": {
  "text": "# Stay close: the ribbon pulls. Units are tiles; boxes are x y width height. All words: docs/ROOMS.md\nname Don't Pull Yet\nbounds 0 -4 35 12\nspawn 2.0 0\nspawn 3.25 0\nspawn 4.5 0\nspawn 5.75 0\nspawn 7.0 0\nspawn 8.25 0\nspawn 9.5 0\nspawn 10.75 0\nterrain 0 -4 15 4\nterrain 18.5 -4 16.5 4\nterrain 15 -4 3.5 2\nterrain 15 -2 1 1\nterrain 16 -2 1 0.5\nmat 14 0 1\nmat 19 0 1\nribbon 5\nitem 26.7 0.2 0.6 0.6\nexit 31.75 0 1.5 2.2\ncog 16.7 1.5\ncog 24 2.5\ncog 29 2.5\n",
  "tip": "You are tied together. Cross one at a time."
 },
 "key_relay": {
  "text": "# Boost, toss, meet on the other side. Units are tiles; boxes are x y width height. All words: docs/ROOMS.md\nname Key Relay\nbounds 0 -2 36 10\nspawn 1.5 0\nspawn 2.5 0\nspawn 3.5 0\nspawn 4.5 0\nspawn 5.5 0\nspawn 6.5 0\nspawn 7.5 0\nspawn 8.5 0\nterrain 0 -2 36 2\nterrain 17 1.35 1 1.5\nterrain 17 3.45 1 4.55\n# whoever stands here as the step also keeps the catch tray level\nplate 15 0 1.5 0.2 tray\nitem 9.7 0.2 0.6 0.6\n# relay <toss box> <tunnel box> <catch pocket x y> <chute x y>\nrelay 16 2.85 1 0.6 17 0 1 1.35 19 3.1 21 0.5\nexit 32.25 0 1.5 2.2\ncog 5 2.5\ncog 13 2.5\ncog 24 2.5\n",
  "tip": "Boost, throw, meet on the other side."
 },
 "leapfrog": {
  "text": "# Whoever is through holds the way for the rest. Web version only (uses flag). All words: docs/ROOMS.md\nname Leapfrog\nbounds 0 -3 62 12\nspawn 1 0\nspawn 1.8 0\nspawn 2.6 0\nspawn 3.4 0\nspawn 4.2 0\nspawn 5 0\nspawn 5.8 0\nspawn 6.6 0\nterrain 0 -3 20 3\nterrain 23.5 -3 20.5 3\nterrain 52 -3 10 3\nterrain 12 4 1 5\ngate g1 12 0 1 4 0 4 16 0.15\nplate 8 0 1.25 0.2 g1\nplate 15 0 1.25 0.2 g1\nflag 13.2 0 6.8 3\nterrain 27 2.3 2 0.4\nmat 25.5 0 1.5\nterrain 32 4 1 5\ngate g2 32 0 1 4 0 4 16 0.15\nplate 27.4 2.7 1.2 0.2 g2\nplate 35.5 0 1.25 0.2 g2\nflag 33.2 0 10 3\nplatform ferry 44 -0.5 2 0.5 6 0 4\nplate 40 0 1.25 0.2 ferry\nplate 53 0 1.25 0.2 ferry\nitem 56.7 0.2 0.6 0.6\nexit 59 0 1.5 2.2\ncog 21.7 2.2\ncog 28 4.8\ncog 48 2.3\n",
  "tip": "Whoever is through holds the door for the other."
 },
 "lift_operators": {
  "text": "# Every lift is run by somebody else. Web version only (uses flag and sweeper). All words: docs/ROOMS.md\nname Lift Operators\nbounds 0 -2 24 19\nspawn 5 0\nspawn 5.8 0\nspawn 6.6 0\nspawn 7.4 0\nspawn 8.2 0\nspawn 9 0\nspawn 9.8 0\nspawn 10.6 0\nterrain 0 -2 24 2\nplatform lift1 0.9 -0.3 2.5 0.3 0 5.5 3.5\nplate 12 0 1.25 0.2 lift1\nterrain 3.5 5 14.5 0.5\nplatform lift2 18.1 -0.3 2.5 0.3 0 5.5 3.5\nplate 14 5.5 1.25 0.2 lift2\nflag 5.9 5.5 12 3\nplatform lift3 3.6 5.2 2.2 0.3 0 5.5 3.5\nplate 10 5.5 1.25 0.2 lift3\nterrain 6 10.5 18 0.5\nplate 9.5 11 1.25 0.2 lift3\nsweeper 13 11 0.8 1 5 0 4\nitem 21.7 14.2 0.6 0.6\nexit 7 11 1.5 2.2\ncog 21 2.5\ncog 8 8\ncog 16 13\n",
  "tip": "Your friend runs your lift. Go up together."
 },
 "crossed_wires": {
  "text": "# One team above, one below, each running the other's path. Web version only. All words: docs/ROOMS.md\nname Crossed Wires\nbounds 0 -3 56 12\nspawn 1 0\nspawn 1.8 0\nspawn 2.6 0\nspawn 3.4 0\nspawn 4.2 0\nspawn 5 0\nspawn 5.8 0\nspawn 6.6 0\nterrain 0 -3 24 3\nterrain 30 -3 26 3\nmat 10 0 2\nterrain 12 2.3 10 0.4\ngate low 19 0 0.6 2.3 0 2.4 16 0.15\nplate 15 2.7 1.25 0.2 low\nplatform span 14 2.2 8 0.5 8 0 10\nplate 21.5 0 1.25 0.2 span\nterrain 30 2.3 8 0.4\nplatform ferry 24 -0.5 2 0.5 4 0 3\nplate 33 2.7 1.25 0.2 ferry\nflag 38 0 6 3\nterrain 48 4 1 5\ngate last 48 0 1 4 0 4 16 1.6\ncrowd 43 0 3 2 last\nitem 51.7 0.2 0.6 0.6\nexit 53.5 0 1.5 2.2\ncog 16 5\ncog 27 2\ncog 41 2.5\n",
  "tip": "One above, one below. You open each other’s way."
 },
 "big_windup": {
  "text": "# Tied together all the way. Web version only. All words: docs/ROOMS.md\nname The Big Wind-Up\nbounds 0 -4 84 14\nspawn 1.5 0\nspawn 2.5 0\nspawn 3.5 0\nspawn 4.5 0\nspawn 5.5 0\nspawn 6.5 0\nspawn 7.5 0\nspawn 8.5 0\nribbon 6\nterrain 0 -4 12 4\nterrain 15 -4 4 4\nterrain 22 -4 34 4\nflag 22 0 6 3\nsweeper 29 0 0.8 1 6 0 4\nplatform hoist 37.6 0 2.3 0.3 0 2.4 3\nterrain 40 0 4 2.7\nplate 40.2 2.7 1 0.2 hoist\nflag 45 0 7 3\ngate ferry 56 -0.5 3 0.5 5 0 3 1.5\n# starts a tile in, so nobody is left at the edge\ncrowd 57.05 0 6.95 2 ferry\nplate 66 0 1.25 0.2 ferry\nterrain 64 -4 20 4\nflag 64 0 6 3\nsweeper 72 0 0.8 1 2 0 4\nitem 77.7 3.35 0.6 0.6\nexit 81 0 1.5 2.2\ncog 13.5 2.2\ncog 42 5.2\ncog 60 2.4\n",
  "tip": "Everything you learned, tied together."
 },
 "special_delivery": {
  "text": "# Throw a friend across, then they help you over. Web version only. All words: docs/ROOMS.md\nname Special Delivery\nbounds 0 -3 46 12\nspawn 1 0\nspawn 1.8 0\nspawn 2.6 0\nspawn 3.4 0\nspawn 4.2 0\nspawn 5 0\nspawn 5.8 0\nspawn 6.6 0\nterrain 0 -3 14 3\nterrain 21 -3 25 3\nplatform bridge 7 -0.5 7 0.5 7 0 14\nplate 24 0 1.25 0.2 bridge\nflag 26 0 5.2 3\nterrain 34 0 3 3.2\nplatform hoist 31.4 -0.3 2.5 0.3 0 3.5 3.5\nplate 35.2 3.2 1.25 0.2 hoist\nitem 40.7 0.2 0.6 0.6\nexit 43 0 1.5 2.2\ncog 17.5 2.5\ncog 29 2.5\ncog 35.7 5.7\n",
  "tip": "Stand on your friend. They face the gap and throw you."
 },
 "seesaw": {
  "text": "# Land on one end, your friend flies off the other. Web version only. All words: docs/ROOMS.md\nname Seesaw\nbounds 0 -2 40 14\nspawn 1.25 0\nspawn 0.5 0\nspawn 1.9 0\nspawn 2.6 0\nspawn 3.3 0\nspawn 4 0\nspawn 4.7 0\nspawn 5.4 0\nterrain 0 -2 40 2\n# seesaw <box to stomp on> <box that launches> <speed>\nseesaw 6 0 1.5 0.2 9 0 1.5 0.2 19\nterrain 10.8 4 7.2 0.5\ngate under 17 0 1 4 0 -4 16 0.15\nplate 13 4.5 1.25 0.2 under\nflag 18.5 0 5 3\nseesaw 24.5 0 1.5 0.2 27.5 0 1.5 0.2 19\nitem 27.95 5 0.6 0.6\nsweeper 31 0 0.8 1 2 0 4\nexit 36.5 0 1.5 2.2\ncog 14.5 7\ncog 22 2.5\ncog 34.5 2.5\n",
  "tip": "Jump onto one end. Your friend flies off the other."
 },
 "night_shift": {
  "text": "# One keeps the lamp on, one walks. Web version only. All words: docs/ROOMS.md\nname Night Shift\nbounds 0 -3 52 12\ndark\nspawn 1 0\nspawn 1.8 0\nspawn 2.6 0\nspawn 3.4 0\nspawn 4.2 0\nspawn 5 0\nspawn 5.8 0\nspawn 6.6 0\nterrain 0 -3 10 3\nterrain 12.5 -3 1.5 3\nterrain 17 -3 1.5 3\nterrain 21 -3 31 3\nplate 7.5 0 1.25 0.2 light\nplate 23 0 1.25 0.2 light\nflag 22 0 6.5 3\nplate 27 0 1.25 0.2 light\nsweeper 31 0 0.8 1 2 0 4\nsweeper 38 0 0.8 1 2 0 4\nplate 44 0 1.25 0.2 light\nitem 46.5 3.35 0.6 0.6\nexit 49 0 1.5 2.2\ncog 13.2 2.2\ncog 17.7 2.2\ncog 35.5 2.5\n",
  "tip": "One of you keeps the lamp on. The other walks."
 },
 "clock_tower": {
  "text": "# Everything at once, all the way up. Web version only. All words: docs/ROOMS.md\nname The Clock Tower\nbounds 0 -2 24 18\nspawn 1.25 0\nspawn 0.5 0\nspawn 1.9 0\nspawn 2.6 0\nspawn 3.3 0\nspawn 10 0\nspawn 10.8 0\nspawn 11.6 0\nterrain 0 -2 24 2\nseesaw 4 0 1.5 0.2 7 0 1.5 0.2 19\nterrain 9 4 12 0.5\nplatform lift1 21.2 -0.3 2.5 0.3 0 4.8 3.5\nplate 11 4.5 1.25 0.2 lift1\nflag 9.5 4.5 11 3\nterrain 0 5.5 3 0.5\nplatform lift2 18 4.2 2.5 0.3 0 5.6 3.5\nplate 0.8 6 1.25 0.2 lift2\nterrain 3.2 9.3 14.6 0.5\nplatform lift3 0.3 5.7 2.5 0.3 0 4.1 3.5\nplate 4 9.8 1.25 0.2 lift3\nflag 3.4 9.8 5 3\nsweeper 10 9.8 0.8 1 2 0 4\nitem 15.7 13.15 0.6 0.6\nexit 5.8 9.8 1.5 2.2\ncog 15 2.4\ncog 1.5 8.4\ncog 13 12.3\n",
  "tip": "All the way to the top, together."
 },
 "bungee": {
  "text": "# Hang from your friend to fetch the prize. Web version only. All words: docs/ROOMS.md\nname Bungee\nbounds 0 -8 38 18\nribbon 3.5\nspawn 1 0\nspawn 1.8 0\nspawn 2.6 0\nspawn 3.4 0\nspawn 4.2 0\nspawn 5 0\nspawn 5.8 0\nspawn 6.6 0\nterrain 0 -8 10 8\nterrain 13.6 -8 8.4 8\nterrain 22 -8 16 11.2\nitem 11.6 -4.6 0.6 0.6\nflag 15 0 5.5 3\nexit 34 3.2 1.5 2.2\ncog 12.2 1.6\ncog 18 2.5\ncog 29 5.7\n",
  "tip": "One stands firm. One hangs, grabs it, and jumps to be slung back."
 },
 "up_we_go": {
  "text": "# Throw one up, the band brings the other. Web version only. All words: docs/ROOMS.md\nname Up We Go\nbounds 0 -2 20 19\nribbon 3.5\nspawn 0.5 0\nspawn 1.25 0\nspawn 1.9 0\nspawn 2.6 0\nspawn 3.3 0\nspawn 4 0\nspawn 4.7 0\nspawn 5.4 0\nterrain 0 -2 20 2\nterrain 7 2.7 8 0.5\nflag 9.5 3.2 5 3\nterrain 0 5.9 5.2 0.5\nflag 0.3 6.4 4.4 3\nterrain 7 9.1 13 0.5\nsweeper 11 9.6 0.8 1 1 0 4\nitem 15.6 9.8 0.6 0.6\nexit 17.5 9.6 1.5 2.2\ncog 5.6 2.5\ncog 1.5 8.8\ncog 9 12\n",
  "tip": "Throw one up. Then jump twice on the tight band."
 },
 "blind_faith": {
  "text": "# Cross without seeing, then light the way back. Web version only. All words: docs/ROOMS.md\nname Blind Faith\nbounds 0 -3 53 12\ndark\nspawn 1 0\nspawn 1.8 0\nspawn 2.6 0\nspawn 3.4 0\nspawn 4.2 0\nspawn 5 0\nspawn 5.8 0\nspawn 6.6 0\nterrain 0 -3 10 3\nterrain 18 -3 35 3\nplatform bridge 2 -0.5 8 0.5 8 0 14\nplate 7.5 0 1.25 0.2 bridge\nplate 20.5 0 1.25 0.2 bridge\nflag 22.5 0 5 3\nplate 26 0 1.25 0.2 light\nsweeper 29.5 0 0.8 1 2 0 4\nsweeper 34 0 0.8 1 2 0 4\nplate 38.5 0 1.25 0.2 light\nplatform hoist 41.4 -0.3 2.5 0.3 0 3.5 3.5\nterrain 44 0 9 3.2\nplate 45.2 3.2 1.25 0.2 hoist\nitem 48 3.4 0.6 0.6\nexit 50.5 3.2 1.5 2.2\ncog 14 2.4\ncog 32 2.5\ncog 42.5 5.7\n",
  "tip": "Walk where you cannot see. Then light the way."
 }
};
