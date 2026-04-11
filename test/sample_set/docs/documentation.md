# Documentation

## Getting Started

Follow these steps to get up and running:

1. Clone the repository
2. Run `npm install`
3. Build with `npm run build`

## Code Example

```ts
import { parseGroups } from "toybox-md";

const result = await parseGroups(markdown);
console.log(result);
```

## Advanced Usage

Here's an image example:

![A sample diagram](./diagram.png)

You can use **bold** or *italic*
You can also nest **bold and *italic* together** in a paragraph.

### Blockquotes

> Markdown is intended to be as easy-to-read
> and easy-to-write as is feasible.

### Lists

Unordered:

- Alpha
- Beta
- Gamma

Ordered:

1. First item
2. Second item
3. Third item
