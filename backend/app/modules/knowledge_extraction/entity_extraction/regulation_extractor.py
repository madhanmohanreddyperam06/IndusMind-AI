"""Regulation entity extractor."""
import re
from typing import List
from app.modules.knowledge_extraction.entity_extraction.base_extractor import BaseEntityExtractor
from app.modules.knowledge_extraction.schemas import ExtractedEntity, ExtractionContext
from app.modules.knowledge_extraction.enums import EntityType, ExtractionMethod
from app.modules.knowledge_extraction.constants import REGULATION_PATTERNS


class RegulationExtractor(BaseEntityExtractor):
    """Extractor for regulation entities."""
    
    def __init__(self):
        super().__init__()
        self.patterns = [re.compile(pattern, re.IGNORECASE) for pattern in REGULATION_PATTERNS]
    
    def get_entity_type(self) -> EntityType:
        return EntityType.REGULATION
    
    def get_extraction_method(self) -> ExtractionMethod:
        return ExtractionMethod.PATTERN_MATCHING
    
    def extract(self, context: ExtractionContext) -> List[ExtractedEntity]:
        entities = []
        text = context.text
        
        for pattern in self.patterns:
            matches = pattern.finditer(text)
            
            for match in matches:
                regulation = match.group()
                start_offset = match.start()
                end_offset = match.end()
                
                page_number = self._find_page_number(context, start_offset)
                section = self._find_section(context, start_offset)
                context_text = self._get_context_text(text, start_offset, end_offset)
                confidence = self._calculate_confidence(regulation, context_text)
                
                entity = ExtractedEntity(
                    name=regulation.upper(),
                    entity_type=EntityType.REGULATION,
                    confidence_score=confidence,
                    page_number=page_number,
                    section=section,
                    start_offset=start_offset,
                    end_offset=end_offset,
                    context=context_text,
                    extraction_method=self.get_extraction_method(),
                    metadata={"regulation": regulation.upper()}
                )
                
                if self.validate_entity(entity):
                    entities.append(entity)
        
        return entities
    
    def _calculate_confidence(self, regulation: str, context: str) -> float:
        confidence = 0.8
        context_lower = context.lower()
        reg_keywords = ['regulation', 'standard', 'compliance', 'requirement', 'mandatory']
        if any(keyword in context_lower for keyword in reg_keywords):
            confidence += 0.1
        return min(confidence, 1.0)
