import { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiDollarSign, FiTag, FiPrinter, FiFilter, FiChevronDown, FiChevronUp } from 'react-icons/fi';

function Products() {
  const { isManager } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState({
    barcode: '',
    name: '',
    category: '',
    price: '',
    cost_price: '',
    stock: '',
    min_stock: '5',
    unit: 'UN'
  });

  // Estados para seleção múltipla e modais
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [showBatchPriceModal, setShowBatchPriceModal] = useState(false);
  const [showRenameCategoryModal, setShowRenameCategoryModal] = useState(false);
  const [batchPrice, setBatchPrice] = useState('');
  const [categoryToRename, setCategoryToRename] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');

  // Estados para filtros avançados
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [stockFilter, setStockFilter] = useState(''); // '', 'normal', 'baixo', 'zerado'
  const [sortBy, setSortBy] = useState('name'); // 'name', 'price_asc', 'price_desc', 'stock_asc', 'stock_desc'

  useEffect(() => {
    loadProducts();
    loadCategories();
  }, [selectedCategory]);

  const loadProducts = async () => {
    try {
      let url = '/products';
      if (selectedCategory) {
        url += `?category=${selectedCategory}`;
      }
      const response = await api.get(url);
      setProducts(response.data);
      setSelectedProducts([]); // Limpar seleção ao recarregar
    } catch (error) {
      toast.error('Erro ao carregar produtos');
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const response = await api.get('/products/categories');
      setCategories(response.data);
    } catch (error) {
      console.error('Erro ao carregar categorias:', error);
    }
  };

  const handleSearch = async (term) => {
    setSearchTerm(term);
    
    // Remove espaços extras
    const cleanTerm = term.trim();
    
    if (cleanTerm.length < 1) {
      loadProducts();
      return;
    }
    
    try {
      // Se for só números, tenta buscar por código de barras primeiro
      if (/^\d+$/.test(cleanTerm)) {
        try {
          const barcodeResponse = await api.get(`/products/barcode/${cleanTerm}`);
          if (barcodeResponse.data) {
            setProducts([barcodeResponse.data]);
            setSelectedProducts([]);
            return;
          }
        } catch (e) {
          // Não encontrou por barcode, vai buscar por nome abaixo
        }
      }
      
      // Busca por nome (sempre, mesmo se for número)
      if (cleanTerm.length >= 2) {
        const response = await api.get(`/products/search/${encodeURIComponent(cleanTerm)}`);
        setProducts(response.data);
        setSelectedProducts([]);
      } else if (/^\d+$/.test(cleanTerm)) {
        // Se for número com menos de 2 dígitos e não achou por barcode
        setProducts([]);
      } else {
        setProducts([]);
      }
    } catch (error) {
      console.error('Erro na busca:', error);
      setProducts([]);
    }
  };

  const openModal = (product = null) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        barcode: product.barcode || '',
        name: product.name,
        category: product.category || '',
        price: product.price.toString(),
        cost_price: product.cost_price?.toString() || '',
        stock: product.stock.toString(),
        min_stock: product.min_stock?.toString() || '5',
        unit: product.unit || 'UN'
      });
    } else {
      setEditingProduct(null);
      setFormData({
        barcode: '',
        name: '',
        category: '',
        price: '',
        cost_price: '',
        stock: '',
        min_stock: '5',
        unit: 'UN'
      });
    }
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const data = {
      ...formData,
      price: parseFloat(formData.price),
      cost_price: formData.cost_price ? parseFloat(formData.cost_price) : 0,
      stock: parseInt(formData.stock) || 0,
      min_stock: parseInt(formData.min_stock) || 5
    };

    try {
      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, data);
        toast.success('Produto atualizado!');
      } else {
        await api.post('/products', data);
        toast.success('Produto cadastrado!');
      }
      setShowModal(false);
      loadProducts();
      loadCategories();
    } catch (error) {
      const message = error.response?.data?.message || 'Erro ao salvar produto';
      toast.error(message);
    }
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`Deseja desativar o produto "${product.name}"?`)) {
      return;
    }

    try {
      await api.delete(`/products/${product.id}`);
      toast.success('Produto desativado!');
      loadProducts();
    } catch (error) {
      toast.error('Erro ao desativar produto');
    }
  };

  // Funções para seleção múltipla
  const toggleProductSelection = (productId) => {
    setSelectedProducts(prev => {
      if (prev.includes(productId)) {
        return prev.filter(id => id !== productId);
      } else {
        return [...prev, productId];
      }
    });
  };

  const toggleSelectAll = () => {
    if (selectedProducts.length === filteredProducts.length) {
      setSelectedProducts([]);
    } else {
      setSelectedProducts(filteredProducts.map(p => p.id));
    }
  };

  // Atualizar preço em lote
  const handleBatchPriceUpdate = async (e) => {
    e.preventDefault();

    if (selectedProducts.length === 0) {
      toast.error('Selecione pelo menos um produto');
      return;
    }

    const price = parseFloat(batchPrice);
    if (isNaN(price) || price < 0) {
      toast.error('Informe um preço válido');
      return;
    }

    try {
      const response = await api.put('/products/batch/price', {
        productIds: selectedProducts,
        price: price
      });
      toast.success(response.data.message);
      setShowBatchPriceModal(false);
      setBatchPrice('');
      loadProducts();
    } catch (error) {
      const message = error.response?.data?.message || 'Erro ao atualizar preços';
      toast.error(message);
    }
  };

  // Renomear categoria
  const openRenameCategoryModal = (category) => {
    setCategoryToRename(category);
    setNewCategoryName(category);
    setShowRenameCategoryModal(true);
  };

  const handleRenameCategory = async (e) => {
    e.preventDefault();

    if (!newCategoryName.trim()) {
      toast.error('Informe o novo nome da categoria');
      return;
    }

    try {
      const response = await api.put('/products/category/rename', {
        oldName: categoryToRename,
        newName: newCategoryName.trim()
      });
      toast.success(response.data.message);
      setShowRenameCategoryModal(false);
      
      // Atualiza o filtro para a nova categoria
      const novaCat = newCategoryName.trim();
      setSelectedCategory(novaCat);
      
      setCategoryToRename('');
      setNewCategoryName('');
      
      // Recarrega categorias primeiro, depois produtos com a nova categoria
      await loadCategories();
      
      // Busca produtos da nova categoria
      const prodResponse = await api.get(`/products?category=${encodeURIComponent(novaCat)}`);
      setProducts(prodResponse.data);
      setSelectedProducts([]);
    } catch (error) {
      const message = error.response?.data?.message || 'Erro ao renomear categoria';
      toast.error(message);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  };

  // Produtos selecionados (para exibir no modal)
  const getSelectedProductsDetails = () => {
    return filteredProducts.filter(p => selectedProducts.includes(p.id));
  };

  // Produtos filtrados e ordenados
  const filteredProducts = useMemo(() => {
    let result = [...products];

    // Filtro por preço mínimo
    if (priceMin) {
      const min = parseFloat(priceMin);
      result = result.filter(p => p.price >= min);
    }

    // Filtro por preço máximo
    if (priceMax) {
      const max = parseFloat(priceMax);
      result = result.filter(p => p.price <= max);
    }

    // Filtro por situação do estoque
    if (stockFilter === 'zerado') {
      result = result.filter(p => p.stock === 0);
    } else if (stockFilter === 'baixo') {
      result = result.filter(p => p.stock > 0 && p.stock <= p.min_stock);
    } else if (stockFilter === 'normal') {
      result = result.filter(p => p.stock > p.min_stock);
    }

    // Ordenação
    switch (sortBy) {
      case 'name':
        result.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'price_asc':
        result.sort((a, b) => a.price - b.price);
        break;
      case 'price_desc':
        result.sort((a, b) => b.price - a.price);
        break;
      case 'stock_asc':
        result.sort((a, b) => a.stock - b.stock);
        break;
      case 'stock_desc':
        result.sort((a, b) => b.stock - a.stock);
        break;
      default:
        break;
    }

    return result;
  }, [products, priceMin, priceMax, stockFilter, sortBy]);

  // Estatísticas para o resumo
  const stats = useMemo(() => {
    const totalItems = filteredProducts.length;
    const totalStock = filteredProducts.reduce((sum, p) => sum + p.stock, 0);
    const totalValue = filteredProducts.reduce((sum, p) => sum + (p.price * p.stock), 0);
    const lowStockCount = filteredProducts.filter(p => p.stock > 0 && p.stock <= p.min_stock).length;
    const outOfStockCount = filteredProducts.filter(p => p.stock === 0).length;

    return { totalItems, totalStock, totalValue, lowStockCount, outOfStockCount };
  }, [filteredProducts]);

  // Limpar filtros avançados
  const clearAdvancedFilters = () => {
    setPriceMin('');
    setPriceMax('');
    setStockFilter('');
    setSortBy('name');
  };

  // Verificar se tem filtros ativos
  const hasActiveFilters = priceMin || priceMax || stockFilter || sortBy !== 'name';

  // Gerar relatório para impressão
  const generateReport = () => {
    const printWindow = window.open('', '_blank');
    
    const categoryTitle = selectedCategory ? ` - Categoria: ${selectedCategory}` : '';
    const stockFilterTitle = stockFilter === 'zerado' ? ' (Estoque Zerado)' : 
                            stockFilter === 'baixo' ? ' (Estoque Baixo)' : 
                            stockFilter === 'normal' ? ' (Estoque Normal)' : '';
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Relatório de Produtos - Mercadinho Dois Irmãos</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
            font-family: Arial, sans-serif; 
            padding: 20px;
            font-size: 12px;
          }
          .header {
            text-align: center;
            margin-bottom: 20px;
            padding-bottom: 15px;
            border-bottom: 2px solid #333;
          }
          .header h1 { font-size: 18px; margin-bottom: 5px; }
          .header p { color: #666; font-size: 11px; }
          .filters-info {
            background: #f5f5f5;
            padding: 10px;
            margin-bottom: 15px;
            border-radius: 4px;
            font-size: 11px;
          }
          .summary {
            display: flex;
            justify-content: space-between;
            margin-bottom: 15px;
            padding: 10px;
            background: #e8f4e8;
            border-radius: 4px;
          }
          .summary-item {
            text-align: center;
          }
          .summary-item strong {
            display: block;
            font-size: 16px;
            color: #2d7a2d;
          }
          table { 
            width: 100%; 
            border-collapse: collapse; 
            margin-top: 10px;
          }
          th, td { 
            border: 1px solid #ddd; 
            padding: 8px; 
            text-align: left;
          }
          th { 
            background: #4a7c59; 
            color: white;
            font-weight: bold;
          }
          tr:nth-child(even) { background: #f9f9f9; }
          tr:hover { background: #f0f0f0; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .stock-low { color: #dc2626; font-weight: bold; }
          .stock-zero { color: #dc2626; background: #fee2e2; }
          .footer {
            margin-top: 20px;
            padding-top: 15px;
            border-top: 1px solid #ddd;
            text-align: center;
            font-size: 10px;
            color: #666;
          }
          @media print {
            body { padding: 10px; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>🛒 MERCADINHO DOIS IRMÃOS</h1>
          <p>Relatório de Produtos${categoryTitle}${stockFilterTitle}</p>
          <p>Gerado em: ${new Date().toLocaleString('pt-BR')}</p>
        </div>

        <div class="summary">
          <div class="summary-item">
            <strong>${stats.totalItems}</strong>
            <span>Produtos</span>
          </div>
          <div class="summary-item">
            <strong>${stats.totalStock}</strong>
            <span>Itens em Estoque</span>
          </div>
          <div class="summary-item">
            <strong>${formatCurrency(stats.totalValue)}</strong>
            <span>Valor Total</span>
          </div>
          <div class="summary-item">
            <strong style="color: ${stats.lowStockCount > 0 ? '#dc2626' : '#2d7a2d'}">${stats.lowStockCount}</strong>
            <span>Estoque Baixo</span>
          </div>
          <div class="summary-item">
            <strong style="color: ${stats.outOfStockCount > 0 ? '#dc2626' : '#2d7a2d'}">${stats.outOfStockCount}</strong>
            <span>Sem Estoque</span>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Código</th>
              <th>Produto</th>
              <th>Categoria</th>
              <th class="text-right">Preço</th>
              <th class="text-center">Estoque</th>
              <th class="text-right">Valor Total</th>
            </tr>
          </thead>
          <tbody>
            ${filteredProducts.map(p => {
              const isLowStock = p.stock > 0 && p.stock <= p.min_stock;
              const isZeroStock = p.stock === 0;
              const rowClass = isZeroStock ? 'stock-zero' : '';
              const stockClass = isLowStock ? 'stock-low' : (isZeroStock ? 'stock-low' : '');
              
              return `
                <tr class="${rowClass}">
                  <td>${p.barcode || '-'}</td>
                  <td>${p.name}</td>
                  <td>${p.category || '-'}</td>
                  <td class="text-right">${formatCurrency(p.price)}</td>
                  <td class="text-center ${stockClass}">${p.stock} ${p.unit}</td>
                  <td class="text-right">${formatCurrency(p.price * p.stock)}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>

        <div class="footer">
          <p>Sistema de Gestão - Mercadinho Dois Irmãos</p>
        </div>

        <script>
          window.onload = function() {
            window.print();
          }
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="products-page">
      <header className="page-header flex justify-between items-center">
        <div>
          <h1>Produtos</h1>
          <p>Gerencie o catálogo de produtos</p>
        </div>
        <div className="flex gap-2">
          {isManager && selectedProducts.length > 0 && (
            <button 
              className="btn btn-secondary" 
              onClick={() => setShowBatchPriceModal(true)}
              title="Alterar preço dos selecionados"
            >
              <FiDollarSign />
              Alterar Preço ({selectedProducts.length})
            </button>
          )}
          {isManager && (
            <button className="btn btn-primary" onClick={() => openModal()}>
              <FiPlus />
              Novo Produto
            </button>
          )}
        </div>
      </header>

      {/* Filtros */}
      <div className="card mb-4">
        <div className="flex gap-4" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: 1, minWidth: 200, marginBottom: 0 }}>
            <div className="input-icon" style={{ position: 'relative' }}>
              <FiSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
              <input
                type="text"
                className="form-input"
                placeholder="Buscar por nome ou código..."
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
                style={{ paddingLeft: '2.5rem' }}
              />
            </div>
          </div>
          <div className="form-group" style={{ width: 200, marginBottom: 0 }}>
            <select
              className="form-input form-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="">Todas categorias</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          
          <button 
            className={`btn ${showAdvancedFilters ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            style={{ position: 'relative' }}
          >
            <FiFilter />
            Filtros
            {hasActiveFilters && (
              <span style={{
                position: 'absolute',
                top: -5,
                right: -5,
                width: 10,
                height: 10,
                background: '#ef4444',
                borderRadius: '50%'
              }} />
            )}
            {showAdvancedFilters ? <FiChevronUp /> : <FiChevronDown />}
          </button>

          <button 
            className="btn btn-secondary"
            onClick={generateReport}
            title="Gerar relatório para impressão"
          >
            <FiPrinter />
            Relatório
          </button>

          {isManager && selectedCategory && (
            <button 
              className="btn btn-secondary"
              onClick={() => openRenameCategoryModal(selectedCategory)}
              title="Renomear esta categoria"
            >
              <FiTag />
              Renomear Categoria
            </button>
          )}
        </div>

        {/* Filtros Avançados */}
        {showAdvancedFilters && (
          <div style={{ 
            marginTop: '1rem', 
            paddingTop: '1rem', 
            borderTop: '1px solid #e5e7eb',
            display: 'flex',
            gap: '1rem',
            flexWrap: 'wrap',
            alignItems: 'flex-end'
          }}>
            <div className="form-group" style={{ marginBottom: 0, minWidth: 120 }}>
              <label className="form-label" style={{ fontSize: '0.8rem' }}>Preço Mínimo</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-input"
                placeholder="R$ 0,00"
                value={priceMin}
                onChange={(e) => setPriceMin(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0, minWidth: 120 }}>
              <label className="form-label" style={{ fontSize: '0.8rem' }}>Preço Máximo</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-input"
                placeholder="R$ 999,00"
                value={priceMax}
                onChange={(e) => setPriceMax(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0, minWidth: 150 }}>
              <label className="form-label" style={{ fontSize: '0.8rem' }}>Situação do Estoque</label>
              <select
                className="form-input form-select"
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
              >
                <option value="">Todos</option>
                <option value="normal">✅ Estoque Normal</option>
                <option value="baixo">⚠️ Estoque Baixo</option>
                <option value="zerado">❌ Sem Estoque</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0, minWidth: 150 }}>
              <label className="form-label" style={{ fontSize: '0.8rem' }}>Ordenar por</label>
              <select
                className="form-input form-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="name">Nome (A-Z)</option>
                <option value="price_asc">Preço (menor → maior)</option>
                <option value="price_desc">Preço (maior → menor)</option>
                <option value="stock_asc">Estoque (menor → maior)</option>
                <option value="stock_desc">Estoque (maior → menor)</option>
              </select>
            </div>
            {hasActiveFilters && (
              <button 
                className="btn btn-sm btn-secondary"
                onClick={clearAdvancedFilters}
                style={{ marginBottom: '0.25rem' }}
              >
                Limpar Filtros
              </button>
            )}
          </div>
        )}
      </div>

      {/* Resumo / Estatísticas */}
      <div className="card mb-4" style={{ 
        display: 'flex', 
        gap: '1.5rem', 
        padding: '1rem 1.5rem',
        background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
        flexWrap: 'wrap'
      }}>
        <div style={{ textAlign: 'center', minWidth: 80 }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#166534' }}>{stats.totalItems}</div>
          <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>Produtos</div>
        </div>
        <div style={{ textAlign: 'center', minWidth: 80 }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#166534' }}>{stats.totalStock}</div>
          <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>Itens em Estoque</div>
        </div>
        <div style={{ textAlign: 'center', minWidth: 100 }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#166534' }}>{formatCurrency(stats.totalValue)}</div>
          <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>Valor Total</div>
        </div>
        {stats.lowStockCount > 0 && (
          <div style={{ textAlign: 'center', minWidth: 80 }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#ea580c' }}>{stats.lowStockCount}</div>
            <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>⚠️ Estoque Baixo</div>
          </div>
        )}
        {stats.outOfStockCount > 0 && (
          <div style={{ textAlign: 'center', minWidth: 80 }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#dc2626' }}>{stats.outOfStockCount}</div>
            <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>❌ Sem Estoque</div>
          </div>
        )}
      </div>

      {/* Info de seleção */}
      {isManager && filteredProducts.length > 0 && (
        <div className="card mb-4" style={{ padding: '0.75rem 1rem', background: '#f0f9ff' }}>
          <div className="flex justify-between items-center">
            <span style={{ color: '#0369a1', fontSize: '0.9rem' }}>
              {selectedProducts.length > 0 
                ? `${selectedProducts.length} produto(s) selecionado(s)` 
                : 'Marque os produtos para alterar o preço em lote'}
            </span>
            {filteredProducts.length > 0 && (
              <button 
                className="btn btn-sm btn-secondary"
                onClick={toggleSelectAll}
              >
                {selectedProducts.length === filteredProducts.length ? 'Desmarcar Todos' : 'Selecionar Todos'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tabela */}
      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                {isManager && (
                  <th style={{ width: 40 }}>
                    <input 
                      type="checkbox"
                      checked={filteredProducts.length > 0 && selectedProducts.length === filteredProducts.length}
                      onChange={toggleSelectAll}
                      title="Selecionar todos"
                    />
                  </th>
                )}
                <th>Código</th>
                <th>Nome</th>
                <th>Categoria</th>
                <th>Preço</th>
                <th>Estoque</th>
                {isManager && <th>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map(product => (
                <tr 
                  key={product.id} 
                  className={selectedProducts.includes(product.id) ? 'selected-row' : ''}
                  style={{
                    ...(selectedProducts.includes(product.id) ? { backgroundColor: '#eff6ff' } : {}),
                    ...(product.stock === 0 ? { backgroundColor: '#fef2f2' } : {})
                  }}
                >
                  {isManager && (
                    <td>
                      <input 
                        type="checkbox"
                        checked={selectedProducts.includes(product.id)}
                        onChange={() => toggleProductSelection(product.id)}
                      />
                    </td>
                  )}
                  <td>{product.barcode || '-'}</td>
                  <td>{product.name}</td>
                  <td>{product.category || '-'}</td>
                  <td>{formatCurrency(product.price)}</td>
                  <td>
                    <span className={product.stock === 0 ? 'text-danger' : (product.stock <= product.min_stock ? 'text-warning' : '')}>
                      {product.stock === 0 ? '❌ ' : (product.stock <= product.min_stock ? '⚠️ ' : '')}
                      {product.stock} {product.unit}
                    </span>
                  </td>
                  {isManager && (
                    <td>
                      <div className="flex gap-2">
                        <button 
                          className="btn btn-sm btn-secondary"
                          onClick={() => openModal(product)}
                        >
                          <FiEdit2 />
                        </button>
                        <button 
                          className="btn btn-sm btn-danger"
                          onClick={() => handleDelete(product)}
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={isManager ? 7 : 5} className="text-center text-muted">
                    Nenhum produto encontrado
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Produto */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingProduct ? 'Editar Produto' : 'Novo Produto'}
              </h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Código de Barras</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.barcode}
                    onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Nome *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Categoria</label>
                  <input
                    type="text"
                    className="form-input"
                    list="categories"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  />
                  <datalist id="categories">
                    {categories.map(cat => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>
                <div className="flex gap-3">
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Preço de Venda *</label>
                    <input
                      type="number"
                      step="0.01"
                      className="form-input"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Preço de Custo</label>
                    <input
                      type="number"
                      step="0.01"
                      className="form-input"
                      value={formData.cost_price}
                      onChange={(e) => setFormData({ ...formData, cost_price: e.target.value })}
                    />
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Estoque</label>
                    <input
                      type="number"
                      className="form-input"
                      value={formData.stock}
                      onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Estoque Mínimo</label>
                    <input
                      type="number"
                      className="form-input"
                      value={formData.min_stock}
                      onChange={(e) => setFormData({ ...formData, min_stock: e.target.value })}
                    />
                  </div>
                  <div className="form-group" style={{ width: 100 }}>
                    <label className="form-label">Unidade</label>
                    <select
                      className="form-input form-select"
                      value={formData.unit}
                      onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    >
                      <option value="UN">UN</option>
                      <option value="KG">KG</option>
                      <option value="L">L</option>
                      <option value="CX">CX</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingProduct ? 'Salvar' : 'Cadastrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Alterar Preço em Lote */}
      {showBatchPriceModal && (
        <div className="modal-overlay" onClick={() => setShowBatchPriceModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <h3 className="modal-title">Alterar Preço em Lote</h3>
              <button className="modal-close" onClick={() => setShowBatchPriceModal(false)}>×</button>
            </div>
            <form onSubmit={handleBatchPriceUpdate}>
              <div className="modal-body">
                <p style={{ marginBottom: '1rem', color: '#6b7280' }}>
                  Você está alterando o preço de <strong>{selectedProducts.length}</strong> produto(s):
                </p>
                
                <div style={{ 
                  maxHeight: 150, 
                  overflowY: 'auto', 
                  marginBottom: '1rem',
                  padding: '0.75rem',
                  background: '#f9fafb',
                  borderRadius: '0.375rem',
                  fontSize: '0.875rem'
                }}>
                  {getSelectedProductsDetails().map(p => (
                    <div key={p.id} style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between',
                      padding: '0.25rem 0',
                      borderBottom: '1px solid #e5e7eb'
                    }}>
                      <span>{p.name}</span>
                      <span style={{ color: '#9ca3af' }}>{formatCurrency(p.price)}</span>
                    </div>
                  ))}
                </div>

                <div className="form-group">
                  <label className="form-label">Novo Preço *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="form-input"
                    placeholder="0,00"
                    value={batchPrice}
                    onChange={(e) => setBatchPrice(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowBatchPriceModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Atualizar Preços
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Renomear Categoria */}
      {showRenameCategoryModal && (
        <div className="modal-overlay" onClick={() => setShowRenameCategoryModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div className="modal-header">
              <h3 className="modal-title">Renomear Categoria</h3>
              <button className="modal-close" onClick={() => setShowRenameCategoryModal(false)}>×</button>
            </div>
            <form onSubmit={handleRenameCategory}>
              <div className="modal-body">
                <p style={{ marginBottom: '1rem', color: '#6b7280' }}>
                  Todos os produtos da categoria "<strong>{categoryToRename}</strong>" serão atualizados.
                </p>
                
                <div className="form-group">
                  <label className="form-label">Novo Nome da Categoria *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowRenameCategoryModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Renomear
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Products;
