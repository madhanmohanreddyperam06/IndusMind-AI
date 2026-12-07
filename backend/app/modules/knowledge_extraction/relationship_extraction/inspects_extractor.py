"""INSPECTS relationship extractor."""
from typing import List
from app.modules.knowledge_extraction.relationship_extraction.base_relationship_extractor import BaseRelationshipExtractor
from app.modules.knowledge_extraction.schemas import ExtractedRelationship, ExtractionContext
from app.modules.knowledge_extraction.enums import RelationshipType, EntityType, ExtractionMethod


class InspectsExtractor(BaseRelationshipExtractor):
    """Extractor for INSPECTS relationships (Inspection -> Equipment)."""
    
    @property
    def source_entity_type(self) -> EntityType:
        return EntityType.INSPECTION

    @property
    def target_entity_type(self) -> EntityType:
        return EntityType.EQUIPMENT

    def get_relationship_type(self) -> RelationshipType:
        return RelationshipType.INSPECTS
    
    def get_extraction_method(self) -> ExtractionMethod:
        return ExtractionMethod.RULE_BASED
    
    def extract(self, context: ExtractionContext, entities: List) -> List[ExtractedRelationship]:
        """Extract INSPECTS relationships."""
        relationships = []
        text = context.text.lower()
        
        inspection_entities = [e for e in entities if e.entity_type == EntityType.INSPECTION]
        equipment_entities = [e for e in entities if e.entity_type == EntityType.EQUIPMENT]
        
        for inspection in inspection_entities:
            for equipment in equipment_entities:
                if self._are_related(inspection, equipment, text, context):
                    relationship = ExtractedRelationship(
                        source_entity_name=inspection.name,
                        target_entity_name=equipment.name,
                        source_entity_type=inspection.entity_type,
                        target_entity_type=equipment.entity_type,
                        relationship_type=RelationshipType.INSPECTS,
                        confidence_score=0.7,
                        page_number=inspection.page_number,
                        paragraph=inspection.paragraph,
                        evidence_text=self._get_evidence_text(context, inspection, equipment),
                        extraction_method=self.get_extraction_method()
                    )
                    
                    if self.validate_relationship(relationship):
                        relationships.append(relationship)
        
        return relationships
    
    def _are_related(self, inspection, equipment, text: str, context: ExtractionContext) -> bool:
        """Check if inspection and equipment are related."""
        if not self._within_distance(inspection, equipment, 500):
            return False
        
        window = self._get_window_text(text, inspection, equipment)
        relationship_keywords = ['inspects', 'inspected', 'inspection of', 'checked']
        if any(keyword in window for keyword in relationship_keywords):
            return True
        
        return True
