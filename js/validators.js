// Regras de negócio e validações do domínio Cardápios do Chef
(function (global) {
  function normalize(str) {
    return (str || '').toString().trim().toLowerCase();
  }

  function autenticar(db, login, senha) {
    const l = (login || '').trim();
    const s = (senha || '').trim();
    if (!l || !s) {
      return { ok: false, mensagem: 'Informe login e senha.' };
    }
    const user = db.usuarios.find(function (u) {
      return u.login === l && u.senha === s;
    });
    if (!user) {
      return { ok: false, mensagem: 'Usuário ou senha inválidos.' };
    }
    if (!user.ativo) {
      return { ok: false, mensagem: 'Conta desabilitada!' };
    }
    return { ok: true, usuario: user, mensagem: 'Login realizado com sucesso.' };
  }

  function validarEmpregado(db, emp, editId) {
    if (!emp.rg || !emp.rg.trim()) return { ok: false, mensagem: 'RG é obrigatório.' };
    if (!emp.nome || !emp.nome.trim()) return { ok: false, mensagem: 'Nome do empregado é obrigatório.' };
    if (!emp.dataIngresso) return { ok: false, mensagem: 'Data de ingresso é obrigatória.' };
    if (isNaN(Number(emp.salario)) || Number(emp.salario) <= 0) {
      return { ok: false, mensagem: 'Salário deve ser um valor positivo.' };
    }
    const cargosValidos = ['Cozinheiro', 'Degustador', 'Editor'];
    if (cargosValidos.indexOf(emp.cargo) === -1) {
      return { ok: false, mensagem: 'Cargo inválido.' };
    }
    const rgDup = db.empregados.some(function (e) {
      return normalize(e.rg) === normalize(emp.rg) && e.id !== editId;
    });
    if (rgDup) {
      return { ok: false, mensagem: 'Já existe um empregado cadastrado com este RG.' };
    }
    return { ok: true };
  }

  function validarCategoria(db, nome) {
    if (!nome || !nome.trim()) return { ok: false, mensagem: 'Informe o nome da categoria.' };
    const dup = db.categorias.some(function (c) { return normalize(c.nome) === normalize(nome); });
    if (dup) return { ok: false, mensagem: 'Categoria já cadastrada.' };
    return { ok: true };
  }

  function validarIngrediente(db, nome, descricao) {
    if (!nome || !nome.trim()) return { ok: false, mensagem: 'Nome do ingrediente é obrigatório.' };
    if (!descricao || !descricao.trim()) return { ok: false, mensagem: 'Descrição do ingrediente é obrigatória.' };
    const dup = db.ingredientes.some(function (i) { return normalize(i.nome) === normalize(nome); });
    if (dup) return { ok: false, mensagem: 'Já existe um ingrediente com esse nome.' };
    return { ok: true };
  }

  function validarReceita(db, receita, editId) {
    if (!receita.codigo || !receita.codigo.trim()) {
      return { ok: false, mensagem: 'Código único da receita é obrigatório.' };
    }
    if (!receita.nome || !receita.nome.trim()) {
      return { ok: false, mensagem: 'Nome da receita é obrigatório.' };
    }
    if (!receita.cozinheiroId) {
      return { ok: false, mensagem: 'Selecione o cozinheiro responsável.' };
    }
    const chef = db.empregados.find(function (e) {
      return e.id === Number(receita.cozinheiroId) && e.cargo === 'Cozinheiro';
    });
    if (!chef) {
      return { ok: false, mensagem: 'Cozinheiro selecionado é inválido.' };
    }
    if (!receita.dataCriacao) {
      return { ok: false, mensagem: 'Data de invenção da receita é obrigatória.' };
    }
    // Regra de negócio: categoria deve existir na lista fixa cadastrada pela empresa
    const cat = db.categorias.find(function (c) { return c.id === Number(receita.categoriaId); });
    if (!cat) {
      return { ok: false, mensagem: 'Categoria inválida ou não cadastrada pela empresa.' };
    }
    if (!receita.porcoes || Number(receita.porcoes) < 1) {
      return { ok: false, mensagem: 'Número de porções deve ser maior ou igual a 1.' };
    }
    if (!receita.modoPreparo || !receita.modoPreparo.trim()) {
      return { ok: false, mensagem: 'Modo de preparo é obrigatório.' };
    }
    if (!receita.ingredientes || receita.ingredientes.length === 0) {
      return { ok: false, mensagem: 'Adicione pelo menos um ingrediente à receita.' };
    }
    for (var i = 0; i < receita.ingredientes.length; i++) {
      var item = receita.ingredientes[i];
      if (!item.ingredienteId || isNaN(Number(item.quantidade)) || Number(item.quantidade) <= 0) {
        return { ok: false, mensagem: 'Todo ingrediente deve ter quantidade numérica positiva (medida é opcional).' };
      }
    }
    // Código único global
    const codDup = db.receitas.some(function (r) {
      return normalize(r.codigo) === normalize(receita.codigo) && r.id !== editId;
    });
    if (codDup) {
      return { ok: false, mensagem: 'Já existe uma receita cadastrada com este código.' };
    }
    // Regra crítica do estudo de caso:
    // Chefs diferentes PODEM criar receitas com o mesmo nome, mas o MESMO chef NÃO pode!
    const nomeDupMesmoChef = db.receitas.some(function (r) {
      return r.cozinheiroId === Number(receita.cozinheiroId) &&
        normalize(r.nome) === normalize(receita.nome) &&
        r.id !== editId;
    });
    if (nomeDupMesmoChef) {
      return { ok: false, mensagem: 'Este cozinheiro já possui uma receita cadastrada com esse mesmo nome.' };
    }
    return { ok: true };
  }

  function validarDegustacao(db, deg) {
    const rec = db.receitas.find(function (r) { return r.id === Number(deg.receitaId); });
    if (!rec) return { ok: false, mensagem: 'Selecione uma receita válida.' };
    const degustador = db.empregados.find(function (e) {
      return e.id === Number(deg.degustadorId) && e.cargo === 'Degustador';
    });
    if (!degustador) return { ok: false, mensagem: 'Selecione um degustador válido.' };
    if (!deg.data) return { ok: false, mensagem: 'Informe a data da degustação.' };
    const nota = Number(deg.nota);
    if (deg.nota === '' || deg.nota === null || isNaN(nota) || nota < 0 || nota > 10) {
      return { ok: false, mensagem: 'A nota da degustação deve estar entre 0 e 10.' };
    }
    return { ok: true };
  }

  function validarLivro(db, livro, editId) {
    if (!livro.titulo || !livro.titulo.trim()) {
      return { ok: false, mensagem: 'Título do livro é obrigatório.' };
    }
    if (!livro.isbn || !livro.isbn.trim()) {
      return { ok: false, mensagem: 'Código ISBN é obrigatório.' };
    }
    const editor = db.empregados.find(function (e) {
      return e.id === Number(livro.editorId) && e.cargo === 'Editor';
    });
    if (!editor) {
      return { ok: false, mensagem: 'Selecione um editor válido.' };
    }
    if (!livro.receitasIds || livro.receitasIds.length === 0) {
      return { ok: false, mensagem: 'O livro deve conter pelo menos uma receita.' };
    }
    const tituloDup = db.livros.some(function (l) {
      return normalize(l.titulo) === normalize(livro.titulo) && l.id !== editId;
    });
    if (tituloDup) {
      return { ok: false, mensagem: 'Já existe um livro cadastrado com este título.' };
    }
    const isbnDup = db.livros.some(function (l) {
      return normalize(l.isbn) === normalize(livro.isbn) && l.id !== editId;
    });
    if (isbnDup) {
      return { ok: false, mensagem: 'Já existe um livro cadastrado com este ISBN.' };
    }
    return { ok: true };
  }

  // Regra de negócio: cozinheiro recém-contratado tem até 45 dias para entregar primeiras receitas
  function statusPrazoCozinheiro(db, empregado, dataRefISO) {
    if (empregado.cargo !== 'Cozinheiro') return null;
    const qtd = db.receitas.filter(function (r) { return r.cozinheiroId === empregado.id; }).length;
    const inicio = new Date(empregado.dataIngresso + 'T00:00:00');
    const ref = new Date((dataRefISO || new Date().toISOString().slice(0, 10)) + 'T00:00:00');
    const dias = Math.floor((ref - inicio) / (1000 * 60 * 60 * 24));
    if (qtd > 0) {
      return { emDia: true, texto: qtd + ' receita(s) entregue(s)' };
    }
    if (dias <= 45) {
      return { emDia: true, texto: 'No prazo inicial (' + (45 - Math.max(0, dias)) + ' dias restantes)' };
    }
    return { emDia: false, texto: 'Atrasado (> 45 dias sem receita)' };
  }

  // Regra de negócio: todo degustador contratado já executou pelo menos um teste
  function degustadoresSemTeste(db) {
    return db.empregados.filter(function (e) {
      if (e.cargo !== 'Degustador') return false;
      return !db.degustacoes.some(function (d) { return d.degustadorId === e.id; });
    });
  }

  global.ChefValidators = {
    autenticar: autenticar,
    validarEmpregado: validarEmpregado,
    validarCategoria: validarCategoria,
    validarIngrediente: validarIngrediente,
    validarReceita: validarReceita,
    validarDegustacao: validarDegustacao,
    validarLivro: validarLivro,
    statusPrazoCozinheiro: statusPrazoCozinheiro,
    degustadoresSemTeste: degustadoresSemTeste
  };
})(window);
