# Security

- Spatium runs only on your computer. It loads nothing from the internet, collects nothing and sends nothing. What you type in the search bar goes to the search engine you chose in `config.js`.
- `config.js` can hold private links. Leave it out when you share your setup or screenshots.
- `install.py` writes only in your Zen profile: the `chrome` folder, and one line in `user.js`. Without `--apply` or `--remove` it writes nothing.
- The setting it turns on lets Zen read style files from your profile. Style files can change how the browser looks, so only use ones you trust.

Found a security problem? Write to extinxi@proton.me, and please don't open a public issue for it first.
