"""Location entity extractor using spaCy NLP."""
import re
from typing import List
from app.modules.knowledge_extraction.entity_extraction.base_extractor import BaseEntityExtractor, get_spacy_nlp
from app.modules.knowledge_extraction.schemas import ExtractedEntity, ExtractionContext
from app.modules.knowledge_extraction.enums import EntityType, ExtractionMethod


class LocationExtractor(BaseEntityExtractor):

    def __init__(self):
        super().__init__()
        self.nlp = None
        self._load_spacy_model()

    def _load_spacy_model(self):
        self.nlp = get_spacy_nlp()
    
    def get_entity_type(self) -> EntityType:
        return EntityType.LOCATION
    
    def get_extraction_method(self) -> ExtractionMethod:
        return ExtractionMethod.SPACY_NER
    
    def extract(self, context: ExtractionContext) -> List[ExtractedEntity]:
        entities = []
        text = context.text
        seen = set()

        if self.nlp:
            doc = self.nlp(text)
            for ent in doc.ents:
                if ent.label_ in ["GPE", "LOC", "FAC"]:
                    location_name = ent.text.strip()
                    seen.add(location_name.lower())
                    start_offset = ent.start_char
                    end_offset = ent.end_char
                    context_text = self._get_context_text(text, start_offset, end_offset)
                    entity = ExtractedEntity(
                        name=location_name,
                        entity_type=EntityType.LOCATION,
                        confidence_score=self._calculate_confidence(location_name, context_text),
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

        loc_patterns = [
            r'\bproduction area\b',
            r'\bcontrol room\b',
            r'\bbuilding\s+[A-Z0-9]+\b',
            r'\bwarehouse(?:\s+[A-Z0-9]+)?\b',
            r'\bplant\s+[A-Z0-9]+\b',
            r'\bstorage area\b',
            r'\bmaintenance bay\b',
        ]
        for pat in loc_patterns:
            for match in re.compile(pat, re.IGNORECASE).finditer(text):
                location_name = match.group().strip()
                if location_name.lower() in seen:
                    continue
                seen.add(location_name.lower())
                start_offset = match.start()
                end_offset = match.end()
                context_text = self._get_context_text(text, start_offset, end_offset)
                entity = ExtractedEntity(
                    name=location_name.title(),
                    entity_type=EntityType.LOCATION,
                    confidence_score=self._calculate_confidence(location_name, context_text),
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
    
    def _calculate_confidence(self, location_name: str, context: str) -> float:
        confidence = 0.7
        context_lower = context.lower()
        loc_keywords = ['plant', 'site', 'facility', 'unit', 'area', 'zone', 'location']
        if any(keyword in context_lower for keyword in loc_keywords):
            confidence += 0.1
        return min(confidence, 1.0)
