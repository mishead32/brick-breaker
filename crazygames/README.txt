CrazyGames version of Brick Breaker: Tunnel Rush.

- index.html: upload this (zipped) on developer.crazygames.com. It is the same game as the phone app, plus the CrazyGames SDK (ads, saved progress, gameplay events).
- store/: cover images (1920x1080, 800x1200, 800x800) and silent preview videos (landscape + portrait).

To rebuild after changing the game: copy app/src/main/assets/index.html here and add these two lines after the <title> tag:
<script>window.CG_BUILD = true;</script>
<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
