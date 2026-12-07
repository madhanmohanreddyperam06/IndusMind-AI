"""ASSIGNED_TO relationship extractor."""
from typing import List
from app.modules.knowledge_extraction.relationship_extraction.base_relationship_extractor import BaseRelationshipExtractor
from app.modules.knowledge_extraction.schemas import ExtractedRelationship, ExtractionContext
from app.modules.knowledge_extraction.enums import RelationshipType, EntityType, ExtractionMethod


class AssignedToExtractor(BaseRelationshipExtractor):
    """Extractor for ASSIGNED_TO relationships (WorkOrder -> Person)."""
    
    @property
    def source_entity_type(self) -> EntityType:
        return EntityType.WORK_ORDER

    @property
    def target_entity_type(self) -> EntityType:
        return EntityType.PERSON

    def get_relationship_type(self) -> RelationshipType:
        return RelationshipType.ASSIGNED_TO
    
    def get_extraction_method(self) -> ExtractionMethod:
        return ExtractionMethod.RULE_BASED
    
    def extract(self, context: ExtractionContext, entities: List) -> List[ExtractedRelationship]:
        """Extract ASSIGNED_TO relationships."""
        relationships = []
        text = context.text.lower()
        
        work_order_entities = [e for e in entities if e.entity_type == EntityType.WORK_ORDER]
        person_entities = [e for e in entities if e.entity_type == EntityType.PERSON]
        
        for work_order in work_order_entities:
            for person in person_entities:
                if self._are_related(work_order, person, text, context):
                    relationship = ExtractedRelationship(
                        source_entity_name=work_order.name,
                        target_entity_name=person.name,
                        source_entity_type=work_order.entity_type,
                        target_entity_type=person.entity_type,
                        relationship_type=RelationshipType.ASSIGNED_TO,
                        confidence_score=0.7,
                        page_number=work_order.page_number,
                        paragraph=work_order.paragraph,
                        evidence_text=self._get_evidence_text(context, work_order, person),
                        extraction_method=self.get_extraction_method()
                    )
                    
                    if self.validate_relationship(relationship):
                        relationships.append(relationship)
        
        return relationships
    
    def _are_related(self, work_order, person, text: str, context: ExtractionContext) -> bool:
        """Check if work order and person are related."""
        if not self._within_distance(work_order, person, 500):
            return False
        
        window = self._get_window_text(text, work_order, person)
        relationship_keywords = ['assigned to', 'allocated to', 'given to', 'assigned for']
        if any(keyword in window for keyword in relationship_keywords):
            return True
        
        return True
