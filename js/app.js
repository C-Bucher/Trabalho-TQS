// Controlador principal da interface Cardápios do Chef
(function () {
  let db = ChefStore.loadDB();
  let currentUser = null;

  function $(id) { return document.getElementById(id); }

  function showAlert(elId, msg, isOk) {
    const el = $(elId);
    el.textContent = msg;
    el.className = 'alert show ' + (isOk ? 'alert-ok' : 'alert-err');
    setTimeout(function () { el.classList.remove('show'); }, 4500);
  }

  function formatMoney(v) {
    return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
  }

  function findById(list, id) {
    return list.find(function (x) { return x.id === Number(id); });
  }

  // --- LOGIN ---
  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const res = ChefValidators.autenticar(db, $('login-user').value, $('login-pass').value);
    if (!res.ok) {
      showAlert('login-alert', res.mensagem, false);
      return;
    }
    currentUser = res.usuario;
    $('login-view').classList.add('hidden');
    $('app-view').classList.remove('hidden');
    $('user-badge').textContent = currentUser.nome + ' (' + currentUser.perfil + ')';
    ChefStore.addLog(db, 'Login efetuado por ' + currentUser.login + '.');
    ChefStore.saveDB(db);
    renderAll();
  });

  $('btn-logout').addEventListener('click', function () {
    currentUser = null;
    $('app-view').classList.add('hidden');
    $('login-view').classList.remove('hidden');
    $('login-pass').value = '';
  });

  $('btn-reset-db').addEventListener('click', function () {
    if (!confirm('Deseja restaurar o banco de dados para o estado padrão de testes?')) return;
    db = ChefStore.resetDB();
    showAlert('app-alert', 'Banco de dados restaurado para o estado inicial.', true);
    renderAll();
  });

  // --- NAVEGAÇÃO POR ABAS ---
  document.querySelectorAll('.nav-tabs button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.nav-tabs button').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      const tab = btn.getAttribute('data-tab');
      document.querySelectorAll('.tab-section').forEach(function (s) { s.classList.add('hidden'); });
      $('tab-' + tab).classList.remove('hidden');
      renderAll();
    });
  });

  // --- RENDERIZAÇÃO GERAL ---
  function renderAll() {
    renderDashboard();
    renderSelects();
    renderReceitas($('busca-receita').value);
    renderEmpregados();
    renderCategoriasEIngredientes();
    renderDegustacoes();
    renderLivros();
  }

  function renderDashboard() {
    const semTeste = db.receitas.filter(function (r) {
      return !db.degustacoes.some(function (d) { return d.receitaId === r.id; });
    }).length;

    $('dashboard-stats').innerHTML =
      '<div class="stat-card"><div class="label">Receitas no Acervo</div><div class="value">' + db.receitas.length + '</div></div>' +
      '<div class="stat-card"><div class="label">Empregados</div><div class="value">' + db.empregados.length + '</div></div>' +
      '<div class="stat-card"><div class="label">Degustações Realizadas</div><div class="value">' + db.degustacoes.length + '</div></div>' +
      '<div class="stat-card"><div class="label">Livros Publicados</div><div class="value">' + db.livros.length + '</div></div>' +
      '<div class="stat-card"><div class="label">Receitas sem Teste</div><div class="value">' + semTeste + '</div></div>';

    const chefs = db.empregados.filter(function (e) { return e.cargo === 'Cozinheiro'; });
    $('dash-cozinheiros').innerHTML = chefs.map(function (c) {
      const st = ChefValidators.statusPrazoCozinheiro(db, c);
      const badge = st.emDia ? 'badge-ok' : 'badge-err';
      return '<tr><td>' + (c.nomeFantasia || c.nome) + '</td><td>' + c.dataIngresso + '</td><td>' + (c.metaMensalReceitas || 0) + '</td>' +
        '<td><span class="badge ' + badge + '">' + st.texto + '</span></td></tr>';
    }).join('');

    $('dash-logs').innerHTML = db.logs.slice(0, 8).map(function (l) {
      return '<tr><td>' + l.data + '</td><td>' + l.acao + '</td></tr>';
    }).join('');
  }

  function renderSelects() {
    const chefs = db.empregados.filter(function (e) { return e.cargo === 'Cozinheiro'; });
    $('rec-chef').innerHTML = chefs.map(function (c) {
      return '<option value="' + c.id + '">' + c.nome + (c.nomeFantasia ? ' (' + c.nomeFantasia + ')' : '') + '</option>';
    }).join('');

    $('rec-categoria').innerHTML = db.categorias.map(function (c) {
      return '<option value="' + c.id + '">' + c.nome + '</option>';
    }).join('');

    $('deg-receita').innerHTML = db.receitas.map(function (r) {
      return '<option value="' + r.id + '">' + r.codigo + ' - ' + r.nome + '</option>';
    }).join('');

    const degs = db.empregados.filter(function (e) { return e.cargo === 'Degustador'; });
    $('deg-degustador').innerHTML = degs.map(function (d) {
      return '<option value="' + d.id + '">' + d.nome + '</option>';
    }).join('');

    const editors = db.empregados.filter(function (e) { return e.cargo === 'Editor'; });
    $('liv-editor').innerHTML = editors.map(function (ed) {
      return '<option value="' + ed.id + '">' + ed.nome + '</option>';
    }).join('');

    $('liv-receitas-checks').innerHTML = db.receitas.map(function (r) {
      const jaPublicada = db.livros.some(function (l) { return l.receitasIds.indexOf(r.id) !== -1; });
      const tag = jaPublicada ? ' (já publicada)' : ' (inédita)';
      return '<label><input type="checkbox" name="liv-rec" value="' + r.id + '"> ' + r.codigo + ' - ' + r.nome + tag + '</label>';
    }).join('');

    if ($('rec-ingredientes-container').children.length === 0) {
      addIngredienteRow();
    }
  }

  // --- INGREDIENTES DINÂMICOS NA RECEITA ---
  function addIngredienteRow(ingId, qtd, medida) {
    const row = document.createElement('div');
    row.className = 'ing-row';
    const options = db.ingredientes.map(function (i) {
      const sel = Number(ingId) === i.id ? ' selected' : '';
      return '<option value="' + i.id + '"' + sel + '>' + i.nome + '</option>';
    }).join('');
    row.innerHTML =
      '<select class="ing-select">' + options + '</select>' +
      '<input type="number" class="ing-qtd" step="0.1" min="0.1" placeholder="Qtd" value="' + (qtd || 1) + '" required>' +
      '<input type="text" class="ing-medida" placeholder="Medida (opcional)" value="' + (medida || '') + '">' +
      '<button type="button" class="btn btn-danger btn-sm btn-rm-ing">X</button>';
    row.querySelector('.btn-rm-ing').addEventListener('click', function () {
      if ($('rec-ingredientes-container').children.length > 1) row.remove();
    });
    $('rec-ingredientes-container').appendChild(row);
  }

  $('btn-add-ing-row').addEventListener('click', function () { addIngredienteRow(); });

  // --- RECEITAS CRUD ---
  function resetReceitaForm() {
    $('receita-form').reset();
    $('rec-edit-id').value = '';
    $('receita-form-title').textContent = 'Cadastrar Nova Receita';
    $('btn-save-receita').textContent = 'Salvar Receita';
    $('btn-cancel-receita').classList.add('hidden');
    $('rec-ingredientes-container').innerHTML = '';
    addIngredienteRow();
  }

  $('btn-cancel-receita').addEventListener('click', resetReceitaForm);

  $('receita-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const editId = $('rec-edit-id').value ? Number($('rec-edit-id').value) : null;
    const ingRows = Array.from($('rec-ingredientes-container').querySelectorAll('.ing-row')).map(function (row) {
      return {
        ingredienteId: Number(row.querySelector('.ing-select').value),
        quantidade: Number(row.querySelector('.ing-qtd').value),
        medida: row.querySelector('.ing-medida').value.trim()
      };
    });

    const receita = {
      id: editId || ChefStore.nextId(db.receitas),
      codigo: $('rec-codigo').value.trim(),
      nome: $('rec-nome').value.trim(),
      cozinheiroId: Number($('rec-chef').value),
      dataCriacao: $('rec-data').value,
      categoriaId: Number($('rec-categoria').value),
      porcoes: Number($('rec-porcoes').value),
      modoPreparo: $('rec-preparo').value.trim(),
      ingredientes: ingRows
    };

    const val = ChefValidators.validarReceita(db, receita, editId);
    if (!val.ok) {
      showAlert('app-alert', val.mensagem, false);
      return;
    }

    if (editId) {
      const idx = db.receitas.findIndex(function (r) { return r.id === editId; });
      db.receitas[idx] = receita;
      ChefStore.addLog(db, 'Receita alterada: ' + receita.codigo + ' - ' + receita.nome);
      showAlert('app-alert', 'Receita alterada com sucesso!', true);
    } else {
      db.receitas.push(receita);
      ChefStore.addLog(db, 'Receita cadastrada: ' + receita.codigo + ' - ' + receita.nome);
      showAlert('app-alert', 'Receita cadastrada com sucesso!', true);
    }

    ChefStore.saveDB(db);
    resetReceitaForm();
    renderAll();
  });

  function renderReceitas(filtro) {
    const q = (filtro || '').trim().toLowerCase();
    const filtradas = db.receitas.filter(function (r) {
      if (!q) return true;
      const chef = findById(db.empregados, r.cozinheiroId);
      const cat = findById(db.categorias, r.categoriaId);
      const blob = [r.codigo, r.nome, chef ? chef.nome : '', cat ? cat.nome : ''].join(' ').toLowerCase();
      return blob.indexOf(q) !== -1;
    });

    $('lista-receitas').innerHTML = filtradas.map(function (r) {
      const chef = findById(db.empregados, r.cozinheiroId);
      const cat = findById(db.categorias, r.categoriaId);
      const degs = db.degustacoes.filter(function (d) { return d.receitaId === r.id; });
      const media = degs.length
        ? (degs.reduce(function (s, d) { return s + Number(d.nota); }, 0) / degs.length).toFixed(1)
        : 'Sem teste';

      const ingText = r.ingredientes.map(function (it) {
        const ing = findById(db.ingredientes, it.ingredienteId);
        return (ing ? ing.nome : '?') + ' (' + it.quantidade + (it.medida ? ' ' + it.medida : '') + ')';
      }).join(', ');

      return '<tr>' +
        '<td><strong>' + r.codigo + '</strong></td>' +
        '<td><strong>' + r.nome + '</strong><br><small style="color:#64748b;">' + ingText + '</small></td>' +
        '<td>' + (chef ? chef.nome : '-') + '</td>' +
        '<td><span class="badge badge-info">' + (cat ? cat.nome : '-') + '</span></td>' +
        '<td>' + r.porcoes + '</td>' +
        '<td>' + media + '</td>' +
        '<td class="actions-row">' +
          '<button class="btn btn-secondary btn-sm" onclick="window._editarReceita(' + r.id + ')">Editar</button>' +
          '<button class="btn btn-danger btn-sm" onclick="window._excluirReceita(' + r.id + ')">Excluir</button>' +
        '</td></tr>';
    }).join('') || '<tr><td colspan="7">Nenhuma receita encontrada.</td></tr>';
  }

  $('btn-buscar-receita').addEventListener('click', function () { renderReceitas($('busca-receita').value); });
  $('busca-receita').addEventListener('input', function () { renderReceitas($('busca-receita').value); });

  window._editarReceita = function (id) {
    const r = findById(db.receitas, id);
    if (!r) return;
    $('rec-edit-id').value = r.id;
    $('rec-codigo').value = r.codigo;
    $('rec-nome').value = r.nome;
    $('rec-chef').value = r.cozinheiroId;
    $('rec-categoria').value = r.categoriaId;
    $('rec-data').value = r.dataCriacao;
    $('rec-porcoes').value = r.porcoes;
    $('rec-preparo').value = r.modoPreparo;
    $('rec-ingredientes-container').innerHTML = '';
    r.ingredientes.forEach(function (it) { addIngredienteRow(it.ingredienteId, it.quantidade, it.medida); });
    $('receita-form-title').textContent = 'Editar Receita (' + r.codigo + ')';
    $('btn-save-receita').textContent = 'Salvar Alterações';
    $('btn-cancel-receita').classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window._excluirReceita = function (id) {
    const r = findById(db.receitas, id);
    if (!r) return;
    if (!confirm('Confirma a exclusão da receita "' + r.nome + '"?')) return;
    db.receitas = db.receitas.filter(function (x) { return x.id !== id; });
    db.degustacoes = db.degustacoes.filter(function (d) { return d.receitaId !== id; });
    db.livros.forEach(function (l) {
      l.receitasIds = l.receitasIds.filter(function (rid) { return rid !== id; });
    });
    ChefStore.addLog(db, 'Receita excluída: ' + r.codigo + ' - ' + r.nome);
    ChefStore.saveDB(db);
    showAlert('app-alert', 'Receita excluída com sucesso!', true);
    renderAll();
  };

  // --- EMPREGADOS ---
  $('emp-cargo').addEventListener('change', function () {
    $('chef-extra-fields').classList.toggle('hidden', $('emp-cargo').value !== 'Cozinheiro');
  });

  $('empregado-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const isChef = $('emp-cargo').value === 'Cozinheiro';
    const rests = $('emp-restaurantes').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    const emp = {
      id: ChefStore.nextId(db.empregados),
      rg: $('emp-rg').value.trim(),
      nome: $('emp-nome').value.trim(),
      cargo: $('emp-cargo').value,
      dataIngresso: $('emp-data').value,
      salario: Number($('emp-salario').value),
      nomeFantasia: isChef ? $('emp-fantasia').value.trim() : '',
      restaurantes: isChef ? rests : [],
      metaMensalReceitas: isChef ? Number($('emp-meta').value || 0) : 0
    };
    const val = ChefValidators.validarEmpregado(db, emp);
    if (!val.ok) {
      showAlert('app-alert', val.mensagem, false);
      return;
    }
    db.empregados.push(emp);
    ChefStore.addLog(db, 'Empregado cadastrado: ' + emp.nome + ' (' + emp.cargo + ')');
    ChefStore.saveDB(db);
    $('empregado-form').reset();
    showAlert('app-alert', 'Empregado cadastrado com sucesso!', true);
    renderAll();
  });

  function renderEmpregados() {
    $('lista-empregados').innerHTML = db.empregados.map(function (e) {
      const extras = e.cargo === 'Cozinheiro'
        ? (e.nomeFantasia || 'Sem nome fantasia') + (e.restaurantes.length ? ' | ' + e.restaurantes.join(', ') : '')
        : '-';
      return '<tr><td>' + e.rg + '</td><td>' + e.nome + '</td><td><span class="badge badge-info">' + e.cargo + '</span></td>' +
        '<td>' + e.dataIngresso + '</td><td>' + formatMoney(e.salario) + '</td><td>' + extras + '</td>' +
        '<td><button class="btn btn-danger btn-sm" onclick="window._excluirEmpregado(' + e.id + ')">Excluir</button></td></tr>';
    }).join('');
  }

  window._excluirEmpregado = function (id) {
    const emp = findById(db.empregados, id);
    if (!emp) return;
    if (!confirm('Confirma a exclusão do empregado "' + emp.nome + '"?')) return;
    db.empregados = db.empregados.filter(function (e) { return e.id !== id; });
    ChefStore.addLog(db, 'Empregado removido: ' + emp.nome);
    ChefStore.saveDB(db);
    showAlert('app-alert', 'Empregado removido!', true);
    renderAll();
  };

  // --- CATEGORIAS & INGREDIENTES ---
  $('categoria-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const nome = $('cat-nome').value.trim();
    const val = ChefValidators.validarCategoria(db, nome);
    if (!val.ok) { showAlert('app-alert', val.mensagem, false); return; }
    db.categorias.push({ id: ChefStore.nextId(db.categorias), nome: nome });
    ChefStore.addLog(db, 'Categoria cadastrada: ' + nome);
    ChefStore.saveDB(db);
    $('cat-nome').value = '';
    showAlert('app-alert', 'Categoria adicionada!', true);
    renderAll();
  });

  $('ingrediente-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const nome = $('ing-nome').value.trim();
    const desc = $('ing-desc').value.trim();
    const val = ChefValidators.validarIngrediente(db, nome, desc);
    if (!val.ok) { showAlert('app-alert', val.mensagem, false); return; }
    db.ingredientes.push({ id: ChefStore.nextId(db.ingredientes), nome: nome, descricao: desc });
    ChefStore.addLog(db, 'Ingrediente cadastrado: ' + nome);
    ChefStore.saveDB(db);
    $('ingrediente-form').reset();
    showAlert('app-alert', 'Ingrediente cadastrado!', true);
    renderAll();
  });

  function renderCategoriasEIngredientes() {
    $('lista-categorias').innerHTML = db.categorias.map(function (c) {
      const qtd = db.receitas.filter(function (r) { return r.categoriaId === c.id; }).length;
      return '<tr><td>' + c.id + '</td><td>' + c.nome + '</td><td>' + qtd + '</td></tr>';
    }).join('');

    $('lista-ingredientes').innerHTML = db.ingredientes.map(function (i) {
      return '<tr><td><strong>' + i.nome + '</strong></td><td>' + i.descricao + '</td></tr>';
    }).join('');
  }

  // --- DEGUSTAÇÕES ---
  $('degustacao-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const deg = {
      id: ChefStore.nextId(db.degustacoes),
      receitaId: Number($('deg-receita').value),
      degustadorId: Number($('deg-degustador').value),
      data: $('deg-data').value,
      nota: Number($('deg-nota').value),
      observacao: $('deg-obs').value.trim()
    };
    const val = ChefValidators.validarDegustacao(db, deg);
    if (!val.ok) { showAlert('app-alert', val.mensagem, false); return; }
    db.degustacoes.push(deg);
    ChefStore.addLog(db, 'Degustação registrada: nota ' + deg.nota + ' para receita #' + deg.receitaId);
    ChefStore.saveDB(db);
    $('degustacao-form').reset();
    showAlert('app-alert', 'Degustação registrada com sucesso!', true);
    renderAll();
  });

  function renderDegustacoes() {
    const semTeste = ChefValidators.degustadoresSemTeste(db);
    if (semTeste.length > 0) {
      $('degustadores-alerta').innerHTML = '<span class="badge badge-warn">Atenção: degustador(es) ainda sem nenhum teste registrado: ' +
        semTeste.map(function (d) { return d.nome; }).join(', ') + '</span>';
    } else {
      $('degustadores-alerta').innerHTML = '<span class="badge badge-ok">Todos os degustadores já executaram pelo menos um teste.</span>';
    }

    $('lista-degustacoes').innerHTML = db.degustacoes.map(function (d) {
      const rec = findById(db.receitas, d.receitaId);
      const deg = findById(db.empregados, d.degustadorId);
      return '<tr><td>' + d.data + '</td><td>' + (rec ? rec.nome : '-') + '</td><td>' + (deg ? deg.nome : '-') + '</td>' +
        '<td><strong>' + Number(d.nota).toFixed(1) + '</strong></td><td>' + (d.observacao || '-') + '</td></tr>';
    }).join('');
  }

  // --- LIVROS ---
  $('livro-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const checked = Array.from(document.querySelectorAll('input[name="liv-rec"]:checked')).map(function (c) { return Number(c.value); });
    const livro = {
      id: ChefStore.nextId(db.livros),
      titulo: $('liv-titulo').value.trim(),
      isbn: $('liv-isbn').value.trim(),
      editorId: Number($('liv-editor').value),
      receitasIds: checked
    };
    const val = ChefValidators.validarLivro(db, livro);
    if (!val.ok) { showAlert('app-alert', val.mensagem, false); return; }
    db.livros.push(livro);
    ChefStore.addLog(db, 'Livro publicado: ' + livro.titulo + ' (ISBN ' + livro.isbn + ')');
    ChefStore.saveDB(db);
    $('livro-form').reset();
    showAlert('app-alert', 'Livro cadastrado com sucesso!', true);
    renderAll();
  });

  function renderLivros() {
    $('lista-livros').innerHTML = db.livros.map(function (l) {
      const editor = findById(db.empregados, l.editorId);
      const nomes = l.receitasIds.map(function (rid) {
        const r = findById(db.receitas, rid);
        return r ? r.nome : '?';
      }).join(', ');
      return '<tr><td><strong>' + l.titulo + '</strong></td><td>' + l.isbn + '</td><td>' + (editor ? editor.nome : '-') + '</td>' +
        '<td>' + nomes + '</td><td><button class="btn btn-danger btn-sm" onclick="window._excluirLivro(' + l.id + ')">Excluir</button></td></tr>';
    }).join('');
  }

  window._excluirLivro = function (id) {
    const l = findById(db.livros, id);
    if (!l) return;
    if (!confirm('Confirma a exclusão do livro "' + l.titulo + '"?')) return;
    db.livros = db.livros.filter(function (x) { return x.id !== id; });
    ChefStore.addLog(db, 'Livro removido: ' + l.titulo);
    ChefStore.saveDB(db);
    showAlert('app-alert', 'Livro excluído!', true);
    renderAll();
  };
})();
