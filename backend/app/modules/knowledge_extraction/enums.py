"""Enums for knowledge extraction module."""
from enum import Enum


class EntityType(str, Enum):
    """Entity types for industrial knowledge extraction."""
    
    EQUIPMENT = "equipment"
    COMPONENT = "component"
    
    FAILURE = "failure"
    CAUSE = "cause"
    
    MAINTENANCE_ACTIVITY = "maintenance_activity"
    INSPECTION = "inspection"
    WORK_ORDER = "work_order"
    
    DOCUMENT_REFERENCE = "document_reference"
    REGULATION = "regulation"
    STANDARD = "standard"
    
    PERSON = "person"
    DEPARTMENT = "department"
    ORGANIZATION = "organization"
    VENDOR = "vendor"
    
    LOCATION = "location"
    
    MEASUREMENT = "measurement"
    DATE = "date"
    PROCESS_PARAMETER = "process_parameter"
    
    RISK = "risk"
    SAFETY = "safety"
    QUALITY = "quality"


class RelationshipType(str, Enum):
    """Relationship types for industrial knowledge extraction."""
    
    HAS_COMPONENT = "has_component"
    FAILED_DUE_TO = "failed_due_to"
    
    CAUSED_BY = "caused_by"
    
    PERFORMED_ON = "performed_on"
    PERFORMED_BY = "performed_by"
    
    INSPECTS = "inspects"
    
    REFERENCES = "references"
    APPLIES_TO = "applies_to"
    
    LOCATED_IN = "located_in"
    
    ASSIGNED_TO = "assigned_to"
    
    RECORDED_IN = "recorded_in"


class ConfidenceLevel(str, Enum):
    """Confidence levels for extracted entities and relationships."""
    
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class ExtractionMethod(str, Enum):
    """Extraction methods used by extractors."""
    
    RULE_BASED = "rule_based"
    SPACY_NER = "spacy_ner"
    DICTIONARY_MATCHING = "dictionary_matching"
    PATTERN_MATCHING = "pattern_matching"
    HYBRID = "hybrid"
