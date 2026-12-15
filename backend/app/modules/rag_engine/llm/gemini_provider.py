from .http_provider import HTTPProvider


class GeminiProvider(HTTPProvider):
    provider_name = "gemini"

    def __init__(self, api_key=None, model="gemini-3.1-flash-lite"):
        super().__init__(api_key, model)
        self.headers = {"x-goog-api-key": api_key}
        self.model_url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}"

    def request(self, prompt, config, stream, schema=None):
        options = {"temperature": config.temperature, "maxOutputTokens": config.max_tokens, "topP": config.top_p}
        if schema is not None:
            options.update(responseMimeType="application/json", responseJsonSchema=schema)
        method = ":streamGenerateContent?alt=sse" if stream else ":generateContent"
        return self.model_url + method, {"contents": [{"parts": [{"text": prompt}]}], "generationConfig": options}

    def content(self, data):
        parts = (data.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
        return "".join(part.get("text", "") for part in parts if not part.get("thought"))

    def usage(self, data):
        usage = data.get("usageMetadata", {})
        return usage.get("promptTokenCount", 0), usage.get("candidatesTokenCount", 0)
