# backend/scripts/test_parser.py
import sys
import os
import json

# Add backend directory to sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app.services.csv_parser import parse_csv_to_json

sample_csv = """Product,"AP-503H"
   Physical Specifications,
      Dimensions,"10x10x5 cm"
      Weight,"500g"
   Performance,
      Max Data Rate,"1.2 Gbps"
      Radio,
         2.4GHz,"2x2 MIMO"
         5GHz,"2x2 MIMO"
"""

def test_parser():
    print("Testing CSV Parser...")
    result = parse_csv_to_json(sample_csv)
    print(json.dumps(result, indent=2))
    
    # Assertions
    assert result["name"] == "AP-503H"
    assert result["specs"]["Physical Specifications"]["Dimensions"] == "10x10x5 cm"
    assert result["specs"]["Performance"]["Radio"]["2.4GHz"] == "2x2 MIMO"
    print("✅ Parser Test Passed!")

if __name__ == "__main__":
    test_parser()
