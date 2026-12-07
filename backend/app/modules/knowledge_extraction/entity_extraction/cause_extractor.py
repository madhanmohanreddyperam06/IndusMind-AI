"""Cause entity extractor."""
import re
from typing import List
from app.modules.knowledge_extraction.entity_extraction.base_extractor import BaseEntityExtractor
from app.modules.knowledge_extraction.schemas import ExtractedEntity, ExtractionContext
from app.modules.knowledge_extraction.enums import EntityType, ExtractionMethod


class CauseExtractor(BaseEntityExtractor):
    """Extractor for cause entities.
    
    Extracts causes of failures or problems (e.g., human error, material defect, 
    improper installation, lack of maintenance).
    """
    
    def __init__(self):
        """Initialize the cause extractor."""
        super().__init__()
        self.cause_keywords = {
            'human error', 'operator error', 'material defect', 'manufacturing defect',
            'improper installation', 'incorrect installation', 'lack of maintenance',
            'poor maintenance', 'inadequate maintenance', 'design flaw', 'design deficiency',
            'aging', 'wear and tear', 'corrosion', 'erosion', 'fatigue', 'overload',
            'overpressure', 'overheating', 'vibration', 'misalignment', 'contamination',
            'foreign material', 'dirt', 'debris', 'moisture', 'water ingress',
            'electrical fault', 'short circuit', 'power surge', 'voltage spike',
            'software error', 'programming error', 'calibration error', 'setpoint error',
            'seal failure', 'gasket failure', 'bearing failure', 'coupling failure',
            'improper operation', 'incorrect operation', 'bypass', 'override',
            'lack of training', 'inadequate training', 'procedural error',
            'communication failure', 'instrument failure', 'sensor failure'
        }
    
    def get_entity_type(self) -> EntityType:
        """Return the entity type."""
        return EntityType.CAUSE
    
    def get_extraction_method(self) -> ExtractionMethod:
        """Return the extraction method."""
        return ExtractionMethod.DICTIONARY_MATCHING
    
    def extract(self, context: ExtractionContext) -> List[ExtractedEntity]:
        """Extract cause entities from the context.
        
        Args:
            context: Extraction context
            
        Returns:
            List of extracted cause entities
        """
        entities = []
        text = context.text
        text_lower = text.lower()
        
        for keyword in self.cause_keywords:
            pattern = re.compile(r'\b' + re.escape(keyword) + r'\b', re.IGNORECASE)
            matches = pattern.finditer(text)
            
            for match in matches:
                cause_name = match.group().strip()
                start_offset = match.start()
                end_offset = match.end()
                
                page_number = self._find_page_number(context, start_offset)
                section = self._find_section(context, start_offset)
                context_text = self._get_context_text(text, start_offset, end_offset)
                
                confidence = self._calculate_confidence(cause_name, context_text)
                
                entity = ExtractedEntity(
                    name=cause_name.title(),
                    entity_type=EntityType.CAUSE,
                    confidence_score=confidence,
                    page_number=page_number,
                    section=section,
                    start_offset=start_offset,
                    end_offset=end_offset,
                    context=context_text,
                    extraction_method=self.get_extraction_method(),
                    metadata={
                        "keyword": keyword,
                        "matched_text": cause_name
                    }
                )
                
                if self.validate_entity(entity):
                    entities.append(entity)
        
        return entities
    
    def _calculate_confidence(self, cause_name: str, context: str) -> float:
        """Calculate confidence score for the entity."""
        confidence = 0.6
        
        context_lower = context.lower()
        cause_context_keywords = ['cause', 'caused by', 'due to', 'reason', 'root cause']
        if any(keyword in context_lower for keyword in cause_context_keywords):
            confidence += 0.2
        
        failure_keywords = ['failure', 'problem', 'issue', 'incident', 'accident']
        if any(keyword in context_lower for keyword in failure_keywords):
            confidence += 0.1
        
        return min(confidence, 1.0)
