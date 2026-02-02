# app/services/csv_parser.py
# Version: 1.0 - Recursive Indented CSV Parser
import csv
import io
from typing import Dict, Any, List

def count_leading_spaces(s: str) -> int:
    """Count number of leading spaces in a string."""
    return len(s) - len(s.lstrip(' '))

def parse_indented_csv(file_content: str) -> Dict[str, Any]:
    """
    Parses an indented CSV content into a nested dictionary.
    Assumes:
    - Lines with no indentation are Root keys.
    - Indented lines are children of the nearest previous line with less indentation.
    - CSV format: Key, Value (Value is optional for Categories).
    """
    lines = file_content.splitlines()
    reader = csv.reader(lines)
    
    root: Dict[str, Any] = {}
    # Stack stores tuples of (indent_level, dict_reference, key_name)
    # We use a dummy root at level -1
    stack = [(-1, root, "ROOT")] 
    
    for row in reader:
        if not row:
            continue
            
        # Reconstruct the original line to count spaces (csv.reader strips them from values usually?)
        # Actually csv.reader might strip spaces if configured, but usually it parses fields.
        # However, we need the raw line for indentation.
        # Let's find the raw line corresponding to this row.
        # Since we splitlines() first, we can iterate lines and reader together?
        # Or just parse the line manually for indentation.
        pass

    # Re-implementation with manual line processing + csv for value parsing
    
    result_dict: Dict[str, Any] = {}
    # Stack: List of (level, current_dict_context)
    # Initialize with level -1 and the result_dict
    stack = [(-1, result_dict)]
    
    for line in lines:
        if not line.strip():
            continue
            
        indent = count_leading_spaces(line)
        
        # Parse CSV line to get Key, Value
        # We use csv.reader on just this line to handle quotes correctly
        row = next(csv.reader([line.strip()]))
        if not row:
            continue
            
        key = row[0].strip()
        value = row[1].strip() if len(row) > 1 else None
        
        # Clean key/value
        if key.endswith(':'):
            key = key[:-1]
            
        # Determine hierarchy
        # Pop stack until we find the parent (level < current indent)
        while stack[-1][0] >= indent:
            stack.pop()
            
        parent_dict = stack[-1][1]
        
        if value:
            # It's a leaf node (Spec)
            parent_dict[key] = value
        else:
            # It's a category node
            new_dict = {}
            parent_dict[key] = new_dict
            stack.append((indent, new_dict))
            
    return result_dict

def parse_csv_to_json(file_content: str) -> Dict[str, Any]:
    """
    Wrapper to handle the specific logic for Device CSVs.
    Extracts 'Product' name and puts the rest into 'specs'.
    """
    full_data = parse_indented_csv(file_content)
    
    # Extract known fields if they exist at root
    product_name = full_data.get("Product", "Unknown Device")
    
    # Remove Product from specs if we want to separate it, or keep it.
    # Let's keep a clean specs dict.
    # Remove Product from display if we want to separate it
    display = full_data.copy()
    if "Product" in display:
        del display["Product"]
        
    return {
        "name": product_name,
        "display": display,
        "spec_order": list(display.keys())
    }
