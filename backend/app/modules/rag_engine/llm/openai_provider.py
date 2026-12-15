from .http_provider import HTTPProvider


class OpenAIProvider(HTTPProvider):
    provider_name = "openai"

    def __init__(self, api_key=None, model="gpt-4.1-mini"):
        super().__init__(api_key, model)
        self.headers = {"Authorization": f"Bearer {api_key}"}
        self.model_url = f"https://api.openai.com/v1/models/{model}"

    def request(self, prompt, config, stream, schema=None):
        body = {"model": self.model, "messages": [{"role": "user", "content": prompt}],
                "stream": stream, "max_completion_tokens": config.max_tokens}
        if not self.model.startswith(("gpt-5", "o1", "o3", "o4")):
            body.update(temperature=config.temperature, top_p=config.top_p)
        if schema is not None:
            body["response_format"] = {"type": "json_schema", "json_schema": {"name": "result", "schema": schema}}
        return "https://api.openai.com/v1/chat/completions", body

    def content(self, data):
        choice = (data.get("choices") or [{}])[0]
        return (choice.get("message") or choice.get("delta") or {}).get("content") or ""

    def usage(self, data):
        usage = data.get("usage") or {}
        return usage.get("prompt_tokens", 0), usage.get("completion_tokens", 0)
