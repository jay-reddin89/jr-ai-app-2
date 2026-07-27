AI Chat Sidebar – Chrome Extension



A modern side-panel AI chat extension with:











Chat – classic single-model conversation







Code – same as chat but with a coding-focused system prompt







Multi – send one message to all configured models at once







Compare – side-by-side dual-model comparison







Settings – add any OpenAI-compatible provider (OpenAI, Groq, Together, local Ollama, LM Studio, etc.)



API keys \& endpoints are stored only in chrome.storage.local on your machine.







How to install (Developer Mode)











Open Chrome → chrome://extensions







Enable Developer mode (top-right toggle)







Click Load unpacked







Select this folder (ai-chat-sidebar)







Click the extension icon (or the puzzle piece) → the side panel opens







Adding a provider











Click the ⚙ icon







Fill in:











Provider Name – anything you like (e.g. “Groq”, “Local Llama”)







API Key – your key (leave blank for local servers that don’t need one)







Base URL – e.g. https://api.openai.com/v1 or http://localhost:11434/v1







Model Name – e.g. gpt-4o-mini, llama3.2, mixtral-8x7b-32768







(Optional) Click Fetch Models to pull the list from /models







Click Save Provider



You can edit or delete providers later from the same screen.







Notes











Works with any OpenAI-compatible /chat/completions endpoint.







For pure local models (Ollama, LM Studio, etc.) leave the API key empty and point the Base URL at your local server.







The extension requests broad host permissions so it can talk to any endpoint you configure.







Conversation history is kept only for the current session (not persisted across reloads yet).



Enjoy the multi-model chaos 🚀s

