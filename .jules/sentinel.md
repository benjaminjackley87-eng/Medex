## 2023-10-24 - KaTeX mXSS via dangerouslySetInnerHTML
**Vulnerability:** Potential DOM XSS (mutation XSS via MathML) when KaTeX string output is rendered directly into `dangerouslySetInnerHTML`, even if passed through DOMPurify.
**Learning:** `dangerouslySetInnerHTML` poses inherent risks when using complex HTML structures like MathML, which can be vulnerable to mXSS depending on the browser parser. KaTeX offers a safe `katex.render(math, element)` API which relies on safe DOM node creation.
**Prevention:** Avoid `katex.renderToString` with `dangerouslySetInnerHTML`. Always wrap third-party DOM rendering logic (like KaTeX or Chart.js) in a React `useEffect` leveraging `useRef` and the library's native, safe DOM rendering methods.
