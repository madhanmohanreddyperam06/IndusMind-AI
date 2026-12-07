"""Person entity extractor using spaCy NLP."""
import re
from typing import List
from app.modules.knowledge_extraction.entity_extraction.base_extractor import BaseEntityExtractor, get_spacy_nlp
from app.modules.knowledge_extraction.schemas import ExtractedEntity, ExtractionContext
from app.modules.knowledge_extraction.enums import EntityType, ExtractionMethod


class PersonExtractor(BaseEntityExtractor):

    def __init__(self):
        super().__init__()
        self.nlp = None
        self._load_spacy_model()

    def _load_spacy_model(self):
        self.nlp = get_spacy_nlp()
    
    def get_entity_type(self) -> EntityType:
        return EntityType.PERSON
    
    def get_extraction_method(self) -> ExtractionMethod:
        return ExtractionMethod.SPACY_NER
    
    def extract(self, context: ExtractionContext) -> List[ExtractedEntity]:
        entities = []
        text = context.text
        seen = set()

        if self.nlp:
            doc = self.nlp(text)
            for ent in doc.ents:
                if ent.label_ == "PERSON":
                    person_name = ent.text.strip()
                    start_offset = ent.start_char
                    end_offset = ent.end_char
                    seen.add((person_name.lower(), start_offset))
                    page_number = self._find_page_number(context, start_offset)
                    section = self._find_section(context, start_offset)
                    context_text = self._get_context_text(text, start_offset, end_offset)
                    confidence = self._calculate_confidence(person_name, context_text)
                    entity = ExtractedEntity(
                        name=person_name,
                        entity_type=EntityType.PERSON,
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
        else:
            name_pattern = re.compile(r'\b([A-Z][a-z]+ [A-Z][a-z]+)\b')
            stop_words = {"The Facility", "Work Order", "Quality Control", "Quality Assurance", "Emergency Shutdown", "Electric Motor", "Control Valve", "Centrifugal Pump"}
            for match in name_pattern.finditer(text):
                person_name = match.group(1)
                if person_name in stop_words:
                    continue
                start_offset = match.start()
                end_offset = match.end()
                page_number = self._find_page_number(context, start_offset)
                section = self._find_section(context, start_offset)
                context_text = self._get_context_text(text, start_offset, end_offset)
                entity = ExtractedEntity(
                    name=person_name,
                    entity_type=EntityType.PERSON,
                    confidence_score=0.7,
                    page_number=page_number,
                    section=section,
                    start_offset=start_offset,
                    end_offset=end_offset,
                    context=context_text,
                    extraction_method=ExtractionMethod.PATTERN_MATCHING,
                    metadata={}
                )
                if self.validate_entity(entity):
                    entities.append(entity)

        return entities
    
    def _calculate_confidence(self, person_name: str, context: str) -> float:
        confidence = 0.7
        context_lower = context.lower()
        person_keywords = ['inspector', 'engineer', 'technician', 'operator', 'manager', 'supervisor']
        if any(keyword in context_lower for keyword in person_keywords):
            confidence += 0.1
        return min(confidence, 1.0)
