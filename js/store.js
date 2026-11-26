// Camada de persistência (localStorage) e dados iniciais do Cardápios do Chef
(function (global) {
  const STORAGE_KEY = 'cardapios_do_chef_db_v1';

  function createSeedData() {
    return {
      usuarios: [
        { id: 1, nome: 'Administrador Geral', login: 'admin', senha: '123', perfil: 'Administrador', ativo: true },
        { id: 2, nome: 'Henrique Fogaça', login: 'chef1', senha: '123', perfil: 'Cozinheiro', ativo: true, empregadoId: 1 },
        { id: 3, nome: 'Paola Carosella', login: 'chef2', senha: '123', perfil: 'Cozinheiro', ativo: true, empregadoId: 2 },
        { id: 4, nome: 'Lucas Mendes', login: 'degustador1', senha: '123', perfil: 'Degustador', ativo: true, empregadoId: 3 },
        { id: 5, nome: 'Marina Silva', login: 'editor1', senha: '123', perfil: 'Editor', ativo: true, empregadoId: 4 },
        { id: 6, nome: 'Usuário Desativado', login: 'inativo', senha: '123', perfil: 'Cozinheiro', ativo: false }
      ],
      empregados: [
        {
          id: 1,
          rg: '12.345.678-9',
          nome: 'Henrique Fogaça',
          dataIngresso: '2024-03-10',
          salario: 8500.00,
          cargo: 'Cozinheiro',
          nomeFantasia: 'Chef Fogaça',
          restaurantes: ['Sal Gastronomia', 'Cão Véio'],
          metaMensalReceitas: 4
        },
        {
          id: 2,
          rg: '23.456.789-0',
          nome: 'Paola Carosella',
          dataIngresso: '2026-11-01',
          salario: 9200.00,
          cargo: 'Cozinheiro',
          nomeFantasia: 'Chef Paola',
          restaurantes: ['Arturito', 'La Guapa'],
          metaMensalReceitas: 5
        },
        {
          id: 3,
          rg: '34.567.890-1',
          nome: 'Lucas Mendes',
          dataIngresso: '2025-01-15',
          salario: 4800.00,
          cargo: 'Degustador',
          nomeFantasia: '',
          restaurantes: [],
          metaMensalReceitas: 0
        },
        {
          id: 4,
          rg: '45.678.901-2',
          nome: 'Marina Silva',
          dataIngresso: '2024-08-20',
          salario: 5600.00,
          cargo: 'Editor',
          nomeFantasia: '',
          restaurantes: [],
          metaMensalReceitas: 0
        }
      ],
      categorias: [
        { id: 1, nome: 'Carne' },
        { id: 2, nome: 'Ave' },
        { id: 3, nome: 'Bolo' },
        { id: 4, nome: 'Torta' },
        { id: 5, nome: 'Sopa' },
        { id: 6, nome: 'Sobremesa' }
      ],
      ingredientes: [
        { id: 1, nome: 'Farinha de Trigo', descricao: 'Farinha branca tradicional para massas e bolos.' },
        { id: 2, nome: 'Açúcar', descricao: 'Açúcar refinado comum.' },
        { id: 3, nome: 'Leite', descricao: 'Leite integral.' },
        { id: 4, nome: 'Ovo', descricao: 'Ovo de galinha inteiro (medida opcional).' },
        { id: 5, nome: 'Peito de Frango', descricao: 'Corte magro de ave.' },
        { id: 6, nome: 'Umeboshi', descricao: 'Ameixa japonesa em conserva salgada e ácida, ingrediente exótico.' },
        { id: 7, nome: 'Blachan', descricao: 'Pasta fermentada de camarão muito usada na culinária do Sudeste Asiático.' }
      ],
      receitas: [
        {
          id: 1,
          codigo: 'REC-001',
          nome: 'Bolo de Cenoura Clássico',
          cozinheiroId: 1,
          dataCriacao: '2026-10-12',
          categoriaId: 3,
          porcoes: 8,
          modoPreparo: 'Bata os ovos, misture farinha, açúcar e leite. Asse em forno médio a 180°C por 40 minutos.',
          ingredientes: [
            { ingredienteId: 1, quantidade: 2, medida: 'xícara' },
            { ingredienteId: 2, quantidade: 1.5, medida: 'xícara' },
            { ingredienteId: 4, quantidade: 3, medida: '' }
          ]
        },
        {
          id: 2,
          codigo: 'REC-002',
          nome: 'Frango Glaceado com Umeboshi',
          cozinheiroId: 2,
          dataCriacao: '2026-11-10',
          categoriaId: 2,
          porcoes: 4,
          modoPreparo: 'Tempere o peito de frango, sele na frigideira e finalize com molho reduzido de umeboshi.',
          ingredientes: [
            { ingredienteId: 5, quantidade: 500, medida: 'g' },
            { ingredienteId: 6, quantidade: 2, medida: 'colher de chá' }
          ]
        }
      ],
      degustacoes: [
        {
          id: 1,
          receitaId: 1,
          degustadorId: 3,
          data: '2026-10-15',
          nota: 9.2,
          observacao: 'Massa fofa e ponto ideal de açúcar.'
        }
      ],
      livros: [
        {
          id: 1,
          titulo: 'Sabores da Casa - Vol. 1',
          isbn: '978-85-333-0227-3',
          editorId: 4,
          receitasIds: [1, 2]
        }
      ],
      logs: [
        { data: '2026-11-26 10:00', acao: 'Sistema inicializado com dados padrão.' }
      ]
    };
  }

  function loadDB() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedData();
        saveDB(seed);
        return seed;
      }
      return JSON.parse(raw);
    } catch (e) {
      return createSeedData();
    }
  }

  function saveDB(db) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {
      // Fallback caso rode em contexto sem localStorage
    }
  }

  function resetDB() {
    const seed = createSeedData();
    saveDB(seed);
    return seed;
  }

  function nextId(list) {
    if (!list || list.length === 0) return 1;
    return Math.max.apply(null, list.map(function (item) { return item.id || 0; })) + 1;
  }

  function addLog(db, acao) {
    const now = new Date();
    const stamp = now.toISOString().slice(0, 16).replace('T', ' ');
    db.logs.unshift({ data: stamp, acao: acao });
    if (db.logs.length > 50) db.logs.pop();
  }

  global.ChefStore = {
    STORAGE_KEY: STORAGE_KEY,
    createSeedData: createSeedData,
    loadDB: loadDB,
    saveDB: saveDB,
    resetDB: resetDB,
    nextId: nextId,
    addLog: addLog
  };
})(window);
