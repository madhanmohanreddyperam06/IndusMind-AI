from .http_provider import HTTPProvider


class OllamaProvider(HTTPProvider):
    provider_name = "ollama"
    requires_key = False
    sse = False
    headers = {}

    def __init__(self, model="llama2", url="http://localhost:11434"):
        super().__init__(model=model)
        self.url = url.rstrip("/")
        self.model_url = self.url + "/api/tags"

    def has_model(self, data):
        return any(m["name"] in (self.model, self.model + ":latest") for m in data.get("models", []))

    def request(self, prompt, config, stream, schema=None):
        body = {"model": self.model, "messages": [{"role": "user", "content": prompt}], "stream": stream,
                "options": {"num_predict": config.max_tokens, "temperature": config.temperature, "top_p": config.top_p}}
        if schema is not None:
            body["format"] = schema
        return self.url + "/api/chat", body

    def content(self, data):
        return data.get("message", {}).get("content", "")

    def usage(self, data):
        return data.get("prompt_eval_count", 0), data.get("eval_count", 0)
