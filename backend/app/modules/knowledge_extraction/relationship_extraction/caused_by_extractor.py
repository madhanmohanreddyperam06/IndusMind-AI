"""CAUSED_BY relationship extractor."""
from typing import List
from app.modules.knowledge_extraction.relationship_extraction.base_relationship_extractor import BaseRelationshipExtractor
from app.modules.knowledge_extraction.schemas import ExtractedRelationship, ExtractionContext
from app.modules.knowledge_extraction.enums import RelationshipType, EntityType, ExtractionMethod


class CausedByExtractor(BaseRelationshipExtractor):
    """Extractor for CAUSED_BY relationships (Failure -> Cause)."""
    
    @property
    def source_entity_type(self) -> EntityType:
        return EntityType.FAILURE

    @property
    def target_entity_type(self) -> EntityType:
        return EntityType.CAUSE

    def get_relationship_type(self) -> RelationshipType:
        return RelationshipType.CAUSED_BY
    
    def get_extraction_method(self) -> ExtractionMethod:
        return ExtractionMethod.RULE_BASED
    
    def extract(self, context: ExtractionContext, entities: List) -> List[ExtractedRelationship]:
        """Extract CAUSED_BY relationships."""
        relationships = []
        text = context.text.lower()
        
        failure_entities = [e for e in entities if e.entity_type == EntityType.FAILURE]
        cause_entities = [e for e in entities if e.entity_type == EntityType.CAUSE]
        
        for failure in failure_entities:
            for cause in cause_entities:
                if self._are_related(failure, cause, text, context):
                    relationship = ExtractedRelationship(
                        source_entity_name=failure.name,
                        target_entity_name=cause.name,
                        source_entity_type=failure.entity_type,
                        target_entity_type=cause.entity_type,
                        relationship_type=RelationshipType.CAUSED_BY,
                        confidence_score=0.7,
                        page_number=failure.page_number,
                        paragraph=failure.paragraph,
                        evidence_text=self._get_evidence_text(context, failure, cause),
                        extraction_method=self.get_extraction_method()
                    )
                    
                    if self.validate_relationship(relationship):
                        relationships.append(relationship)
        
        return relationships
    
    def _are_related(self, failure, cause, text: str, context: ExtractionContext) -> bool:
        """Check if failure and cause are related."""
        if not self._within_distance(failure, cause, 500):
            return False
        
        window = self._get_window_text(text, failure, cause)
        relationship_keywords = ['caused by', 'due to', 'because of', 'result of']
        if any(keyword in window for keyword in relationship_keywords):
            return True
        
        return True
