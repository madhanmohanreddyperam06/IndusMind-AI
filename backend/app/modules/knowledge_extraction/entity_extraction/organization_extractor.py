"""Organization entity extractor using spaCy NLP."""
import re
from typing import List
from app.modules.knowledge_extraction.entity_extraction.base_extractor import BaseEntityExtractor, get_spacy_nlp
from app.modules.knowledge_extraction.schemas import ExtractedEntity, ExtractionContext
from app.modules.knowledge_extraction.enums import EntityType, ExtractionMethod


class OrganizationExtractor(BaseEntityExtractor):

    def __init__(self):
        super().__init__()
        self.nlp = None
        self._load_spacy_model()

    def _load_spacy_model(self):
        self.nlp = get_spacy_nlp()
    
    def get_entity_type(self) -> EntityType:
        return EntityType.ORGANIZATION
    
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
                    seen.add(org_name.lower())
                    start_offset = ent.start_char
                    end_offset = ent.end_char
                    page_number = self._find_page_number(context, start_offset)
                    section = self._find_section(context, start_offset)
                    context_text = self._get_context_text(text, start_offset, end_offset)
                    confidence = self._calculate_confidence(org_name, context_text)
                    entity = ExtractedEntity(
                        name=org_name,
                        entity_type=EntityType.ORGANIZATION,
                        confidence_score=confidence,
                        page_number=page_number,
                        section=section,
                        start_offset=start_offset,
                        end_offset=end_offset,
                        context=context_text,
                        extraction_method=self.get_extraction_method(),
                        metadata={"spacy_label": ent.label_}
                    )
                    if self.validate_entity(entity):
                        entities.append(entity)

        org_pattern = re.compile(
            r'\b([A-Z][A-Za-z0-9&]+(?:\s+[A-Z][A-Za-z0-9&]+)*\s+(?:Corporation|Corp\.?|Industries|Inc\.?|Ltd\.?|LLC|GmbH|Co\.?))\b'
        )
        for match in org_pattern.finditer(text):
            org_name = match.group(1).strip()
            if org_name.lower() in seen:
                continue
            seen.add(org_name.lower())
            start_offset = match.start()
            end_offset = match.end()
            context_text = self._get_context_text(text, start_offset, end_offset)
            entity = ExtractedEntity(
                name=org_name,
                entity_type=EntityType.ORGANIZATION,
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
    
    def _calculate_confidence(self, org_name: str, context: str) -> float:
        confidence = 0.7
        context_lower = context.lower()
        org_keywords = ['company', 'corporation', 'ltd', 'llc', 'inc', 'organization']
        if any(keyword in context_lower for keyword in org_keywords):
            confidence += 0.1
        return min(confidence, 1.0)
