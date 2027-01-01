# PulmTalks website

You never need to write code. Everything you will change is in the **content** folder.

## Put the site online (once, about 10 minutes)

1. Sign in at github.com. Press **+** at the top right, then **New repository**.
2. Name it `pulmtalks`, choose **Public**, and press **Create repository**.
3. Press **uploading an existing file**. Open this folder on your computer, select everything inside it, and drag it into the page. Press **Commit changes**.
4. Open **Settings**, then **Pages**. Under Source choose **Deploy from a branch**. Under Branch choose **main** and **/ (root)**. Press **Save**.
5. Wait up to 10 minutes. Your site is at `https://mmirchanda.github.io/pulmtalks/`

## Add a Spotify link

1. In Spotify, open the episode. Press **Share**, then **Copy episode link**.
2. On GitHub, open `content`, then `episodes.txt`. Press the **pencil**.
3. Paste the link after `Spotify:`. Add a title, guest and show notes in the same block.
4. Press **Commit changes**. The player appears on your site within a few minutes.

## Add an infographic

1. Save the picture as a PNG or JPG with a simple name, such as `ards-basics.png`. Tall pictures (1080 x 1350) look best.
2. On GitHub, open the `infographics` folder. Press **Add file**, then **Upload files**. Drop the picture in and press **Commit changes**.
3. Open `content`, then `infographics.txt`. Press the **pencil**. Copy a block, paste it at the top, and change the words. After `Image:` type the file name exactly, including capital letters.
4. Press **Commit changes**. It appears within a few minutes.

Once you have more than six, topic buttons appear by themselves, made from the `Tag:` lines.

## Add an episode or a post

Copy a whole block, paste it below, and change the words. Keep a line with `---` between blocks.

| To change | Edit |
|---|---|
| Home page banner | `content/banner.txt` |
| Podcast episodes and show notes | `content/episodes.txt` |
| Infographics | `content/infographics.txt`, with the pictures in the `infographics` folder |
| AI and technology vlog | `content/machine-rounds.txt` |
| Value-based care posts | `content/worth-it.txt` |

The **Latest** row on the home page updates itself: the last episode with a Spotify link, and the first post in each of the other two files. Put new episodes at the bottom and new posts at the top.

**Vent Master** and **Shock Master** need no editing. They are teaching simulators built into the site.

**Trial Radar** needs no editing. It searches PubMed each time someone opens it.

If something looks wrong, open the file on GitHub, press **History**, and copy back an earlier version.

## Guides (readable pages for Google)
Most infographics also have a page in the `guides` folder, with the same words as text (the two asthma pages are on hold). If you change the medical wording in a picture, change its guide page too. To link a new one, add a `Page: guides/your-file.html` line in `content/infographics.txt` and add its address to `sitemap.xml`. Keep `googlee7dd4cf92f5e283f.html`: Google uses it to confirm you own the site.
