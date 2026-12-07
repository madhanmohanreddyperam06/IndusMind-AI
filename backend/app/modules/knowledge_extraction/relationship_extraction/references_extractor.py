"""REFERENCES relationship extractor."""
from typing import List
from app.modules.knowledge_extraction.relationship_extraction.base_relationship_extractor import BaseRelationshipExtractor
from app.modules.knowledge_extraction.schemas import ExtractedRelationship, ExtractionContext
from app.modules.knowledge_extraction.enums import RelationshipType, EntityType, ExtractionMethod


class ReferencesExtractor(BaseRelationshipExtractor):
    """Extractor for REFERENCES relationships (Document -> Equipment)."""
    
    @property
    def source_entity_type(self) -> EntityType:
        return EntityType.DOCUMENT_REFERENCE

    @property
    def target_entity_type(self) -> EntityType:
        return EntityType.EQUIPMENT

    def get_relationship_type(self) -> RelationshipType:
        return RelationshipType.REFERENCES
    
    def get_extraction_method(self) -> ExtractionMethod:
        return ExtractionMethod.RULE_BASED
    
    def extract(self, context: ExtractionContext, entities: List) -> List[ExtractedRelationship]:
        """Extract REFERENCES relationships."""
        relationships = []
        text = context.text.lower()
        
        doc_entities = [e for e in entities if e.entity_type == EntityType.DOCUMENT_REFERENCE]
        equipment_entities = [e for e in entities if e.entity_type == EntityType.EQUIPMENT]
        
        for doc in doc_entities:
            for equipment in equipment_entities:
                if self._are_related(doc, equipment, text, context):
                    relationship = ExtractedRelationship(
                        source_entity_name=doc.name,
                        target_entity_name=equipment.name,
                        source_entity_type=doc.entity_type,
                        target_entity_type=equipment.entity_type,
                        relationship_type=RelationshipType.REFERENCES,
                        confidence_score=0.7,
                        page_number=doc.page_number,
                        paragraph=doc.paragraph,
                        evidence_text=self._get_evidence_text(context, doc, equipment),
                        extraction_method=self.get_extraction_method()
                    )
                    
                    if self.validate_relationship(relationship):
                        relationships.append(relationship)
        
        return relationships
    
    def _are_related(self, doc, equipment, text: str, context: ExtractionContext) -> bool:
        """Check if document and equipment are related."""
        if not self._within_distance(doc, equipment, 500):
            return False
        
        window = self._get_window_text(text, doc, equipment)
        relationship_keywords = ['references', 'refers to', 'mentions', 'describes', 'covers']
        if any(keyword in window for keyword in relationship_keywords):
            return True
        
        return True
