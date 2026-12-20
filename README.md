# Azwad Sifat · AI Engineer

Portfolio site for AI engineering roles: LLM apps, RAG with cited answers, LangChain agents with memory, and LangGraph multi-agent workflows.

Live: https://sifatazwad879-coder.github.io/AI-Engineer/

## Pages

| File | What it is |
| --- | --- |
| `index.html` | Home: hero, the four-layer stack, the **Ask my CV** demo, experience, contact |
| `builds.html` | The ten builds, filterable by layer, with how each works and why it's built that way |
| `learning.html` | Seven completed courses (NeonLearn plus six more), and a map of what is built versus learned |
| `404.html` | Not-found page for GitHub Pages |
| `files/` | CV and résumé PDFs linked from every page |

## Ask my CV

The home page runs real semantic search over the CV in the browser. The CV's profile, contact, availability, skills, builds, training and education
sections were split into 20 chunks, and the chunks and six preset questions were embedded offline with `all-MiniLM-L6-v2` (mean-pooled, normalised),
then stored as int8 in `assets/rag-data.js`. `assets/site.js` computes cosine similarity live and cites only chunks
scoring 0.30 or more. Answer text is pre-written from the retrieved chunks, since the site has no model behind it.

If the CV changes, re-embed the chunks with the same model and regenerate `assets/rag-data.js`.

## Stack

Plain HTML, CSS and JavaScript with no build step. GitHub Pages serves it from the root of the `main` branch.
