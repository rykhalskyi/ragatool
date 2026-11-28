import pytest
import numpy as np
from unittest.mock import MagicMock, patch

from app.internal.tools import register_tools

@pytest.fixture
def mcp_manager():
    manager = MagicMock()
    manager.is_enabled.return_value = True
    return manager

@pytest.fixture
def captured_tools(mcp_manager):
    tools = {}
    
    class MockMcpServer:
        def tool(self, name=None):
            def decorator(func):
                tools[func.__name__] = func
                return func
            return decorator

    mock_server = MockMcpServer()
    register_tools(mock_server, mcp_manager)
    return tools

class TestAddFactTool:

    @patch('app.internal.tools.get_db_connection')
    @patch('app.internal.tools.get_collection_by_name')
    @patch('app.internal.tools.create_collection')
    @patch('app.internal.tools.vector_store.get_collection')
    @patch('app.internal.tools.embed_documents')
    def test_add_fact_success(self, mock_embed_documents, mock_get_collection, mock_create_collection, mock_get_collection_by_name, mock_get_db, captured_tools):
        # Arrange
        add_fact_func = captured_tools['add_fact']
        mock_get_collection_by_name.return_value = None # Simulate collection missing
        
        mock_db = MagicMock()
        mock_get_db.return_value.__enter__.return_value = mock_db
        
        mock_collection = MagicMock()
        mock_collection.metadata = {}
        mock_get_collection.return_value = mock_collection
        
        mock_embed_documents.return_value = [np.array([0.1, 0.2, 0.3])]

        # Act
        result = add_fact_func(fact="User likes pizza", summary="User's food preference")

        # Assert
        assert result["status"] == "success"
        mock_create_collection.assert_called_once()
        mock_collection.add.assert_called_once()
        args, kwargs = mock_collection.add.call_args
        assert kwargs['documents'] == ["User likes pizza"]
        assert kwargs['metadatas'][0]['summary'] == "User's food preference"
        assert 'embeddings' in kwargs

    def test_add_fact_mcp_disabled(self, captured_tools, mcp_manager):
        # Arrange
        mcp_manager.is_enabled.return_value = False
        tools = {}
        class MockMcpServer:
            def tool(self, name=None):
                def decorator(func):
                    tools[func.__name__] = func
                    return func
                return decorator
        register_tools(MockMcpServer(), mcp_manager)
        add_fact_func = tools['add_fact']

        # Act
        result = add_fact_func(fact="User likes pizza", summary="User's food preference")
        
        # Assert
        assert result == {"status": "error", "message": "MCP server is disabled."}

class TestGetSummaryTool:

    @patch('app.internal.tools.get_db_connection')
    @patch('app.internal.tools.get_summary_by_type')
    def test_get_summaries_returns_all_summaries(self, mock_get_summary_by_type, mock_get_db, captured_tools):
        # Arrange
        get_summaries_func = captured_tools['get_summaries']
        
        from app.schemas.summary import Summary, SummaryType
        
        mock_summaries = [
            Summary(id="1", collection_id="test_col", type=SummaryType.TOC, summary="TOC 1"),
            Summary(id="2", collection_id="test_col", type=SummaryType.TOC, summary="TOC 2"),
        ]
        mock_get_summary_by_type.return_value = mock_summaries
        
        mock_db = MagicMock()
        mock_get_db.return_value.__enter__.return_value = mock_db
        
        # Act
        result = get_summaries_func(collection_name="test_col", summary_type=2)  # 2 = SummaryType.TOC
        
        # Assert
        assert result["status"] == "success"
        assert "summaries" in result
        assert len(result["summaries"]) == 2
        assert result["summaries"][0]["summary"] == "TOC 1"
        assert result["summaries"][1]["summary"] == "TOC 2"
        mock_get_summary_by_type.assert_called_once()

    @patch('app.internal.tools.get_db_connection')
    @patch('app.internal.tools.get_summary_by_type')
    def test_get_summaries_empty_list(self, mock_get_summary_by_type, mock_get_db, captured_tools):
        # Arrange
        get_summaries_func = captured_tools['get_summaries']
        
        mock_get_summary_by_type.return_value = []
        
        mock_db = MagicMock()
        mock_get_db.return_value.__enter__.return_value = mock_db
        
        # Act
        result = get_summaries_func(collection_name="test_col", summary_type=2)
        
        # Assert
        assert result["status"] == "error"
        assert "No summaries found" in result["message"]

    def test_get_summaries_invalid_type(self, captured_tools):
        # Arrange
        get_summaries_func = captured_tools['get_summaries']
        
        # Act
        result = get_summaries_func(collection_name="test_col", summary_type=99)
        
        # Assert
        assert result["status"] == "error"
        assert "Invalid summary type" in result["message"]

    def test_get_summaries_mcp_disabled(self, mcp_manager):
        # Arrange
        mcp_manager.is_enabled.return_value = False
        tools = {}
        class MockMcpServer:
            def tool(self, name=None):
                def decorator(func):
                    tools[func.__name__] = func
                    return func
                return decorator
        register_tools(MockMcpServer(), mcp_manager)
        get_summaries_func = tools['get_summaries']

        # Act
        result = get_summaries_func(collection_name="test_col", summary_type=2)
        
        # Assert
        assert result == {"status": "error", "message": "MCP server is disabled."}

class TestWikiTools:

    @patch('app.internal.tools.get_db_connection')
    @patch('app.internal.tools.create_summary')
    def test_add_wiki_page_success(self, mock_create_summary, mock_get_db, captured_tools):
        # Arrange
        add_wiki_func = captured_tools['add_wiki_page']
        
        from app.schemas.summary import Summary, SummaryType
        mock_summary = Summary(id="wiki_123", collection_id="test_col", type=SummaryType.WIKI, summary="content", metadata="{}")
        mock_create_summary.return_value = mock_summary
        
        mock_db = MagicMock()
        mock_get_db.return_value.__enter__.return_value = mock_db
        
        # Act
        result = add_wiki_func(collection_id="Test Col", page_title="My Title", type="Character", tags=["tag1"], text="Wiki content")
        
        # Assert
        assert result["status"] == "success"
        assert result["page_id"] == "wiki_123"
        mock_create_summary.assert_called_once()
        args, _ = mock_create_summary.call_args
        passed_summary = args[1]
        assert passed_summary.collection_id == "test_col"
        assert passed_summary.type == SummaryType.WIKI
        assert passed_summary.summary == "Wiki content"
        import json
        meta = json.loads(passed_summary.metadata)
        assert meta["title"] == "My Title"
        assert meta["type"] == "Character"
        assert meta["tags"] == ["tag1"]

    @patch('app.internal.tools.get_db_connection')
    @patch('app.internal.tools.get_summary_by_id')
    @patch('app.internal.tools.edit_summary')
    def test_edit_wiki_page_success(self, mock_edit_summary, mock_get_summary_by_id, mock_get_db, captured_tools):
        # Arrange
        edit_wiki_func = captured_tools['edit_wiki_page']
        
        from app.schemas.summary import Summary, SummaryType
        mock_existing = Summary(id="wiki_123", collection_id="test_col", type=SummaryType.WIKI, summary="old", metadata="{}")
        mock_get_summary_by_id.return_value = mock_existing
        
        mock_db = MagicMock()
        mock_get_db.return_value.__enter__.return_value = mock_db
        
        # Act
        result = edit_wiki_func(page_id="wiki_123", page_title="New Title", type="Location", tags=["tag2"], text="New content")
        
        # Assert
        assert result["status"] == "success"
        mock_edit_summary.assert_called_once()
        args, _ = mock_edit_summary.call_args
        passed_summary = args[2]
        assert passed_summary.id == "wiki_123"
        assert passed_summary.summary == "New content"
        import json
        meta = json.loads(passed_summary.metadata)
        assert meta["title"] == "New Title"

    @patch('app.internal.tools.get_db_connection')
    @patch('app.internal.tools.get_summary_by_id')
    def test_get_wiki_page_success(self, mock_get_summary_by_id, mock_get_db, captured_tools):
        # Arrange
        get_wiki_func = captured_tools['get_wiki_page']
        
        from app.schemas.summary import Summary, SummaryType
        import json
        metadata = json.dumps({"title": "Test Wiki", "type": "Plot", "tags": ["important"]})
        mock_summary = Summary(id="wiki_123", collection_id="test_col", type=SummaryType.WIKI, summary="Wiki text", metadata=metadata)
        mock_get_summary_by_id.return_value = mock_summary
        
        mock_db = MagicMock()
        mock_get_db.return_value.__enter__.return_value = mock_db
        
        # Act
        result = get_wiki_func(page_id="wiki_123")
        
        # Assert
        assert result["status"] == "success"
        assert result["result"]["title"] == "Test Wiki"
        assert result["result"]["text"] == "Wiki text"
        assert result["result"]["tags"] == ["important"]

    @patch('app.internal.tools.get_db_connection')
    @patch('app.internal.tools.get_summary_by_id')
    def test_get_wiki_page_not_found(self, mock_get_summary_by_id, mock_get_db, captured_tools):
        # Arrange
        get_wiki_func = captured_tools['get_wiki_page']
        mock_get_summary_by_id.return_value = None
        
        mock_db = MagicMock()
        mock_get_db.return_value.__enter__.return_value = mock_db
        
        # Act
        result = get_wiki_func(page_id="nonexistent")
        
        # Assert
        assert result["status"] == "error"
        assert "not found" in result["message"]
