"""APPLIES_TO relationship extractor."""
from typing import List
from app.modules.knowledge_extraction.relationship_extraction.base_relationship_extractor import BaseRelationshipExtractor
from app.modules.knowledge_extraction.schemas import ExtractedRelationship, ExtractionContext
from app.modules.knowledge_extraction.enums import RelationshipType, EntityType, ExtractionMethod


class AppliesToExtractor(BaseRelationshipExtractor):
    """Extractor for APPLIES_TO relationships (Regulation -> Equipment)."""
    
    @property
    def source_entity_type(self) -> EntityType:
        return EntityType.REGULATION

    @property
    def target_entity_type(self) -> EntityType:
        return EntityType.EQUIPMENT

    def get_relationship_type(self) -> RelationshipType:
        return RelationshipType.APPLIES_TO
    
    def get_extraction_method(self) -> ExtractionMethod:
        return ExtractionMethod.RULE_BASED
    
    def extract(self, context: ExtractionContext, entities: List) -> List[ExtractedRelationship]:
        """Extract APPLIES_TO relationships."""
        relationships = []
        text = context.text.lower()
        
        regulation_entities = [e for e in entities if e.entity_type in (EntityType.REGULATION, EntityType.STANDARD)]
        equipment_entities = [e for e in entities if e.entity_type == EntityType.EQUIPMENT]
        
        for regulation in regulation_entities:
            for equipment in equipment_entities:
                if self._are_related(regulation, equipment, text, context):
                    relationship = ExtractedRelationship(
                        source_entity_name=regulation.name,
                        target_entity_name=equipment.name,
                        source_entity_type=regulation.entity_type,
                        target_entity_type=equipment.entity_type,
                        relationship_type=RelationshipType.APPLIES_TO,
                        confidence_score=0.7,
                        page_number=regulation.page_number,
                        paragraph=regulation.paragraph,
                        evidence_text=self._get_evidence_text(context, regulation, equipment),
                        extraction_method=self.get_extraction_method()
                    )
                    
                    if self.validate_relationship(relationship):
                        relationships.append(relationship)
        
        return relationships
    
    def _are_related(self, regulation, equipment, text: str, context: ExtractionContext) -> bool:
        """Check if regulation and equipment are related."""
        if not self._within_distance(regulation, equipment, 500):
            return False
        
        window = self._get_window_text(text, regulation, equipment)
        relationship_keywords = ['applies to', 'applicable to', 'covers', 'governs', 'regulates']
        if any(keyword in window for keyword in relationship_keywords):
            return True
        
        return True
