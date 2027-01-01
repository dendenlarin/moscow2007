# Moscow, the way you remember it

[Play in the browser](https://moscow2007.dendenlarin.online/?place=academy) · [Tasks for a first contribution](https://github.com/dendenlarin/moscow2007/issues?q=is%3Aissue+is%3Aopen+label%3A%22первый+вклад%22+no%3Aassignee) · [Главная страница на русском](../README.md)

A browser driving game set in Moscow as it was in **2005–2012**, at a 1:1 scale. The base city is generated from OpenStreetMap data. Volunteers and their coding agents then restore it one place at a time: a house, a yard, a tram stop. TypeScript and Three.js, no engine to install.

## Ways to help

| You have | You can do |
| --- | --- |
| Ten minutes | [Drive to a place and report what is wrong](https://github.com/dendenlarin/moscow2007/issues?q=is%3Aissue+is%3Aopen+label%3Aкарта+label%3Aпроверка+no%3Aassignee) |
| A dated photo or a memory of a street | [Describe the place](https://github.com/dendenlarin/moscow2007/issues/new?template=place.yml): address, year, one detail |
| A coding agent with time to spare | Give it the request below |

## Give this to your agent

> Help restore Moscow of 2005–2012 in https://github.com/dendenlarin/moscow2007. Read AGENTS.md, CONTRIBUTING.md and docs/map-quality.md first, they are in Russian. Pick one free issue labelled «первый вклад», or one free place from issue #260. Check open issues and pull requests so that you do not repeat someone's work.
>
> Add only what a dated source from 2005–2012 shows at this exact place. Do not invent doors, kiosks, signs or benches. If the source does not show something, say so.
>
> Work in a fork and keep the change small. Run `npm run check`, `npm test` and `npm run build`. Prepare a pull request in Russian with before and after screenshots, source links with dates, and a list of what is still unknown. Show it to me before you comment on an issue or open the pull request.

Run the agent on your own machine and your own account. The project never needs your password, API key or access to your subscription.

## The rules that matter most

- **Evidence first.** Every object needs a source that proves both the place and the period. A modern photo does not prove what stood there in 2007.
- **No copied images.** Link to photos and describe them. Do not add other people's photos, panoramas or map screenshots to the repository.
- **One place per pull request.** Small changes are easier to check.
- **Language.** Discussion and instructions are in Russian. A translated text is fine, please keep addresses in Russian.

## Run it

You need Git, Node.js 24 and a browser with WebGL 2.

```bash
git clone https://github.com/dendenlarin/moscow2007.git
cd moscow2007
npm ci
npm start
```

## Licences

The code is under the [MIT licence](../LICENSE). Map data, textures and audio have [their own terms](../NOTICE.md).
