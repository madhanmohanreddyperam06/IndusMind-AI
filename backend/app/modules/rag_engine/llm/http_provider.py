"""Shared transport for hosted models and locally served Ollama models."""
import json
import httpx
from .base_provider import GenerationResult, LLMProvider
from ..exceptions import ProviderException


class HTTPProvider(LLMProvider):
    requires_key = True
    sse = True

    async def initialize(self):
        if self.requires_key and not self.api_key:
            raise ProviderException(f"{self.provider_name} API key is not configured")
        self._is_initialized = True

    def get_model_info(self):
        return {"provider": self.provider_name, "model": self.model,
                "available": bool(self.api_key) if self.requires_key else bool(self.url),
                "capabilities": ["generation", "streaming", "summarization", "structured"]}

    async def health_check(self):
        if not self.get_model_info()["available"]:
            return False
        try:
            async with httpx.AsyncClient(timeout=5) as client:
                result = await client.get(self.model_url, headers=self.headers)
                return result.is_success and self.has_model(result.json())
        except (httpx.HTTPError, ValueError):
            return False

    def has_model(self, data):
        return True

    async def _generate(self, prompt, config, schema=None):
        self._ensure_initialized()
        url, payload = self.request(prompt, self._validate_config(config), False, schema)
        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(url, json=payload, headers=self.headers)
            response.raise_for_status()
            data = response.json()
        text = self.content(data)
        if not text:
            raise ProviderException("The model returned no text")
        tokens_in, tokens_out = self.usage(data)
        return GenerationResult(text, tokens_in, tokens_out, tokens_in + tokens_out, self.model)

    async def generate_answer(self, prompt, config=None):
        return await self._generate(prompt, config)

    async def summarize(self, text, max_length=200, style="concise"):
        return await self.generate_answer(f"Write a {style} summary in at most {max_length} words.\n\n{text}")

    async def generate_structured_output(self, prompt, schema_definition, config=None):
        result = await self._generate(prompt, config, schema_definition)
        value = json.loads(result.text)
        if not isinstance(value, dict):
            raise ProviderException("Expected a JSON object")
        return value

    async def generate_answer_stream(self, prompt, config=None):
        self._ensure_initialized()
        url, payload = self.request(prompt, self._validate_config(config), True)
        async with httpx.AsyncClient(timeout=90) as client:
            async with client.stream("POST", url, json=payload, headers=self.headers) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if not line or (self.sse and not line.startswith("data:")):
                        continue
                    line = line.removeprefix("data:").strip()
                    if line == "[DONE]":
                        return
                    event = json.loads(line)
                    if "error" in event:
                        raise ProviderException("Provider reported a streaming error")
                    text = self.content(event)
                    if text:
                        yield text
                    if event.get("done"):
                        return
