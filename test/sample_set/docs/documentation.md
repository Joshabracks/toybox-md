# Documentation

## Getting Started

Follow these steps to get up and running:
## Install
`npm i Joshabracks/toybox-md`

## Code Example

```ts
import { parseMD, renderSite, readdir } from "toybox-md";
import { writeFile } from "node:fs/promises";

readdir('./site')                                                   // Read files recursively from given directory
    .then(parseMD)                                                  // Convert files to MDData (markdown data)
    .then((data) => renderSite(data, {title: 'The Way'}))           // Render HTML text from MDData object
    .then((html) => writeFile('./build/index.html', html, 'utf8'))  // Write file (Or serve text)
```

<!-- This is a regular comment -->

<!-- Button label="Click me" / -->

Some text after comments.
