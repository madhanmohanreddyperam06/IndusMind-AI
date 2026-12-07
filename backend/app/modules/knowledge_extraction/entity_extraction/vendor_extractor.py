"""Vendor entity extractor using spaCy NLP."""
import re
from typing import List
from app.modules.knowledge_extraction.entity_extraction.base_extractor import BaseEntityExtractor, get_spacy_nlp
from app.modules.knowledge_extraction.schemas import ExtractedEntity, ExtractionContext
from app.modules.knowledge_extraction.enums import EntityType, ExtractionMethod


class VendorExtractor(BaseEntityExtractor):

    def __init__(self):
        super().__init__()
        self.nlp = None
        self._load_spacy_model()

    def _load_spacy_model(self):
        self.nlp = get_spacy_nlp()
    
    def get_entity_type(self) -> EntityType:
        return EntityType.VENDOR
    
    def get_extraction_method(self) -> ExtractionMethod:
        return ExtractionMethod.SPACY_NER
    
    def extract(self, context: ExtractionContext) -> List[ExtractedEntity]:
        entities = []
        text = context.text
        seen = set()

        if self.nlp:
            doc = self.nlp(text)
            for ent in doc.ents:
                if ent.label_ in ["ORG", "COMPANY"]:
                    org_name = ent.text.strip()
                    start_offset = ent.start_char
                    end_offset = ent.end_char
                    context_text = self._get_context_text(text, start_offset, end_offset)
                    if self._is_vendor_context(context_text):
                        seen.add(org_name.lower())
                        entity = ExtractedEntity(
                            name=org_name,
                            entity_type=EntityType.VENDOR,
                            confidence_score=self._calculate_confidence(org_name, context_text),
                            page_number=self._find_page_number(context, start_offset),
                            section=self._find_section(context, start_offset),
                            start_offset=start_offset,
                            end_offset=end_offset,
                            context=context_text,
                            extraction_method=self.get_extraction_method(),
                            metadata={"spacy_label": ent.label_}
                        )
                        if self.validate_entity(entity):
                            entities.append(entity)

        vendor_pattern = re.compile(
            r'\b([A-Z][A-Za-z0-9&]+(?:\s+[A-Z][A-Za-z0-9&]+)*\s+(?:Corporation|Corp\.?|Industries|Inc\.?|Ltd\.?|LLC|GmbH|Co\.?))\b'
        )
        for match in vendor_pattern.finditer(text):
            org_name = match.group(1).strip()
            if org_name.lower() in seen:
                continue
            start_offset = match.start()
            end_offset = match.end()
            context_text = self._get_context_text(text, start_offset, end_offset)
            if self._is_vendor_context(context_text):
                seen.add(org_name.lower())
                entity = ExtractedEntity(
                    name=org_name,
                    entity_type=EntityType.VENDOR,
                    confidence_score=self._calculate_confidence(org_name, context_text),
                    page_number=self._find_page_number(context, start_offset),
                    section=self._find_section(context, start_offset),
                    start_offset=start_offset,
                    end_offset=end_offset,
                    context=context_text,
                    extraction_method=ExtractionMethod.PATTERN_MATCHING,
                    metadata={}
                )
                if self.validate_entity(entity):
                    entities.append(entity)

        return entities
    
    def _is_vendor_context(self, context: str) -> bool:
        """Check if context suggests vendor/supplier."""
        context_lower = context.lower()
        vendor_keywords = ['vendor', 'supplier', 'manufacturer', 'oem', 'contractor', 'service provider']
        return any(keyword in context_lower for keyword in vendor_keywords)
    
    def _calculate_confidence(self, vendor_name: str, context: str) -> float:
        confidence = 0.6
        if self._is_vendor_context(context):
            confidence += 0.2
        return min(confidence, 1.0)
