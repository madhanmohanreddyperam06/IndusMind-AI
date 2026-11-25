#!/usr/bin/env python3
"""
Verification script for Python 3.11 environment setup.
Run this after installing Python 3.11 and creating the virtual environment.
"""

import sys
import importlib

def check_python_version():
    """Check if Python version is 3.11.x"""
    version = sys.version_info
    print(f"Python Version: {sys.version}")
    if version.major == 3 and version.minor == 11:
        print("✅ Python 3.11 detected")
        return True
    else:
        print(f"❌ Python 3.11 required, but {version.major}.{version.minor} detected")
        return False

def check_import(package_name, import_name=None):
    """Check if a package can be imported."""
    if import_name is None:
        import_name = package_name
    try:
        importlib.import_module(import_name)
        print(f"✅ {package_name}")
        return True
    except ImportError as e:
        print(f"❌ {package_name} - {e}")
        return False

def main():
    print("=" * 60)
    print("IndusMind AI - Python 3.11 Environment Verification")
    print("=" * 60)
    print()

    # Check Python version
    python_ok = check_python_version()
    print()

    if not python_ok:
        print("\n❌ Please install Python 3.11 and create a new virtual environment")
        print("   See PYTHON_SETUP.md for instructions")
        return

    print("Checking critical dependencies...")
    print()

    # Web/API
    print("Web/API Framework:")
    web_ok = all([
        check_import("fastapi"),
        check_import("uvicorn"),
        check_import("pydantic"),
    ])
    print()

    # Database
    print("Database:")
    db_ok = all([
        check_import("sqlalchemy"),
        check_import("alembic"),
        check_import("pymysql"),
    ])
    print()

    # Graph/Vector Databases
    print("Graph/Vector Databases:")
    graph_ok = all([
        check_import("neo4j"),
        check_import("qdrant_client", "qdrant_client"),
    ])
    print()

    # Document Processing
    print("Document Processing:")
    doc_ok = all([
        check_import("pdfplumber"),
        check_import("python-docx", "docx"),
        check_import("pandas"),
        check_import("openpyxl"),
        check_import("PIL", "Pillow"),
    ])
    print()

    # NLP/AI
    print("NLP/AI:")
    nlp_ok = all([
        check_import("spacy"),
        check_import("torch"),
        check_import("sentence_transformers", "sentence_transformers"),
    ])
    print()

    # Security
    print("Security:")
    security_ok = all([
        check_import("jose", "python_jose"),
        check_import("passlib"),
        check_import("cryptography"),
    ])
    print()

    # Overall result
    all_ok = all([web_ok, db_ok, graph_ok, doc_ok, nlp_ok, security_ok])

    print("=" * 60)
    if all_ok:
        print("✅ All dependencies installed successfully!")
        print("   You can now run: python main.py")
    else:
        print("❌ Some dependencies are missing or failed to import")
        print("   Run: pip install -r requirements.txt")
    print("=" * 60)

if __name__ == "__main__":
    main()
