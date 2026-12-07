"""Failure entity extractor."""
import re
from typing import List
from app.modules.knowledge_extraction.entity_extraction.base_extractor import BaseEntityExtractor
from app.modules.knowledge_extraction.schemas import ExtractedEntity, ExtractionContext
from app.modules.knowledge_extraction.enums import EntityType, ExtractionMethod
from app.modules.knowledge_extraction.constants import FAILURE_MODES


class FailureExtractor(BaseEntityExtractor):
    """Extractor for failure mode entities.
    
    Extracts failure modes like leakage, bearing failure, corrosion, overheating, etc.
    """
    
    def __init__(self):
        """Initialize the failure extractor."""
        super().__init__()
        self.failure_keywords = FAILURE_MODES.copy()
    
    def get_entity_type(self) -> EntityType:
        """Return the entity type."""
        return EntityType.FAILURE
    
    def get_extraction_method(self) -> ExtractionMethod:
        """Return the extraction method."""
        return ExtractionMethod.DICTIONARY_MATCHING
    
    def extract(self, context: ExtractionContext) -> List[ExtractedEntity]:
        """Extract failure entities from the context.
        
        Args:
            context: Extraction context
            
        Returns:
            List of extracted failure entities
        """
        entities = []
        text = context.text
        text_lower = text.lower()
        
        for keyword in self.failure_keywords:
            pattern = re.compile(r'\b' + re.escape(keyword) + r'\b', re.IGNORECASE)
            matches = pattern.finditer(text)
            
            for match in matches:
                failure_name = match.group().strip()
                start_offset = match.start()
                end_offset = match.end()
                
                page_number = self._find_page_number(context, start_offset)
                section = self._find_section(context, start_offset)
                context_text = self._get_context_text(text, start_offset, end_offset)
                
                confidence = self._calculate_confidence(failure_name, context_text)
                
                entity = ExtractedEntity(
                    name=failure_name.title(),
                    entity_type=EntityType.FAILURE,
                    confidence_score=confidence,
                    page_number=page_number,
                    section=section,
                    start_offset=start_offset,
                    end_offset=end_offset,
                    context=context_text,
                    extraction_method=self.get_extraction_method(),
                    metadata={
                        "keyword": keyword,
                        "matched_text": failure_name
                    }
                )
                
                if self.validate_entity(entity):
                    entities.append(entity)
        
        return entities
    
    def _calculate_confidence(self, failure_name: str, context: str) -> float:
        """Calculate confidence score for the entity.
        
        Args:
            failure_name: Failure name
            context: Context text
            
        Returns:
            Confidence score
        """
        confidence = 0.7
        
        context_lower = context.lower()
        failure_context_keywords = ['failure', 'failed', 'fault', 'defect', 'problem', 'issue']
        if any(keyword in context_lower for keyword in failure_context_keywords):
            confidence += 0.2
        
        equipment_keywords = ['pump', 'valve', 'motor', 'equipment', 'system']
        if any(keyword in context_lower for keyword in equipment_keywords):
            confidence += 0.1
        
        return min(confidence, 1.0)
