// Suíte de testes automatizados (unitários e funcionais) - Cardápios do Chef
(function () {
  function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'Falha na asserção');
  }

  function freshDB() {
    return ChefStore.createSeedData();
  }

  const tests = [
    {
      id: 'CT-01',
      nome: 'Login com credenciais válidas (usuário ativo)',
      fn: function () {
        const db = freshDB();
        const r = ChefValidators.autenticar(db, 'admin', '123');
        assert(r.ok === true && r.usuario.perfil === 'Administrador', 'Esperava login aprovado como Administrador');
      }
    },
    {
      id: 'CT-02',
      nome: 'Login bloqueado para conta inativa',
      fn: function () {
        const db = freshDB();
        const r = ChefValidators.autenticar(db, 'inativo', '123');
        assert(r.ok === false && r.mensagem === 'Conta desabilitada!', 'Esperava mensagem Conta desabilitada!');
      }
    },
    {
      id: 'CT-03',
      nome: 'Login rejeitado com senha incorreta',
      fn: function () {
        const db = freshDB();
        const r = ChefValidators.autenticar(db, 'chef1', 'errada');
        assert(r.ok === false, 'Esperava falha de autenticação');
      }
    },
    {
      id: 'CT-04',
      nome: 'Cadastrar receita válida com ingrediente sem medida (ex: ovo)',
      fn: function () {
        const db = freshDB();
        const rec = {
          codigo: 'REC-010',
          nome: 'Torta de Frango',
          cozinheiroId: 1,
          dataCriacao: '2026-11-20',
          categoriaId: 4,
          porcoes: 6,
          modoPreparo: 'Misture os ingredientes e leve ao forno.',
          ingredientes: [
            { ingredienteId: 4, quantidade: 2, medida: '' },
            { ingredienteId: 5, quantidade: 400, medida: 'g' }
          ]
        };
        const r = ChefValidators.validarReceita(db, rec);
        assert(r.ok === true, 'Receita com ingrediente sem medida deveria ser aceita');
      }
    },
    {
      id: 'CT-05',
      nome: 'Bloquear mesmo cozinheiro cadastrando duas receitas com o mesmo nome',
      fn: function () {
        const db = freshDB();
        const rec = {
          codigo: 'REC-011',
          nome: 'Bolo de Cenoura Clássico', // Já existe para cozinheiroId = 1
          cozinheiroId: 1,
          dataCriacao: '2026-11-21',
          categoriaId: 3,
          porcoes: 8,
          modoPreparo: 'Modo alternativo.',
          ingredientes: [{ ingredienteId: 1, quantidade: 2, medida: 'xícara' }]
        };
        const r = ChefValidators.validarReceita(db, rec);
        assert(r.ok === false && r.mensagem.indexOf('mesmo nome') !== -1, 'Deveria bloquear duplicidade de nome para o mesmo chef');
      }
    },
    {
      id: 'CT-06',
      nome: 'Permitir chefs diferentes com receita de mesmo nome',
      fn: function () {
        const db = freshDB();
        const rec = {
          codigo: 'REC-012',
          nome: 'Bolo de Cenoura Clássico', // Chef 1 tem, mas Chef 2 não!
          cozinheiroId: 2,
          dataCriacao: '2026-11-21',
          categoriaId: 3,
          porcoes: 10,
          modoPreparo: 'Versão da Chef Paola.',
          ingredientes: [{ ingredienteId: 1, quantidade: 3, medida: 'xícara' }]
        };
        const r = ChefValidators.validarReceita(db, rec);
        assert(r.ok === true, 'Chefs diferentes devem poder ter receitas com o mesmo nome');
      }
    },
    {
      id: 'CT-07',
      nome: 'Bloquear receita com categoria não registrada pela empresa',
      fn: function () {
        const db = freshDB();
        const rec = {
          codigo: 'REC-013',
          nome: 'Sopa Especial',
          cozinheiroId: 1,
          dataCriacao: '2026-11-21',
          categoriaId: 999, // Inexistente
          porcoes: 2,
          modoPreparo: 'Cozinhe tudo.',
          ingredientes: [{ ingredienteId: 3, quantidade: 200, medida: 'ml' }]
        };
        const r = ChefValidators.validarReceita(db, rec);
        assert(r.ok === false && r.mensagem.indexOf('Categoria') !== -1, 'Categoria inválida deveria ser rejeitada');
      }
    },
    {
      id: 'CT-08',
      nome: 'Bloquear cadastro de receita com código único duplicado',
      fn: function () {
        const db = freshDB();
        const rec = {
          codigo: 'REC-001',
          nome: 'Bolo de Fubá',
          cozinheiroId: 2,
          dataCriacao: '2026-11-21',
          categoriaId: 3,
          porcoes: 6,
          modoPreparo: 'Assar 35 min.',
          ingredientes: [{ ingredienteId: 1, quantidade: 1, medida: 'xícara' }]
        };
        const r = ChefValidators.validarReceita(db, rec);
        assert(r.ok === false && r.mensagem.indexOf('código') !== -1, 'Código duplicado deveria ser rejeitado');
      }
    },
    {
      id: 'CT-09',
      nome: 'Cadastrar ingrediente exótico único com descrição',
      fn: function () {
        const db = freshDB();
        const r = ChefValidators.validarIngrediente(db, 'Kiri', 'Queijo cremoso suave usado em recheios finos.');
        assert(r.ok === true, 'Ingrediente novo deveria ser aceito');
        const dup = ChefValidators.validarIngrediente(db, 'Umeboshi', 'Repetido');
        assert(dup.ok === false, 'Ingrediente com nome repetido deveria ser bloqueado');
      }
    },
    {
      id: 'CT-10',
      nome: 'Bloquear empregado com RG duplicado ou salário inválido',
      fn: function () {
        const db = freshDB();
        const dup = ChefValidators.validarEmpregado(db, {
          rg: '12.345.678-9', nome: 'Outro', dataIngresso: '2026-11-01', salario: 3000, cargo: 'Editor'
        });
        assert(dup.ok === false, 'RG duplicado deveria falhar');
        const sal = ChefValidators.validarEmpregado(db, {
          rg: '99.999.999-9', nome: 'Novo', dataIngresso: '2026-11-01', salario: 0, cargo: 'Editor'
        });
        assert(sal.ok === false, 'Salário zerado deveria falhar');
      }
    },
    {
      id: 'CT-11',
      nome: 'Registrar degustação válida e bloquear nota fora de 0 a 10',
      fn: function () {
        const db = freshDB();
        const ok = ChefValidators.validarDegustacao(db, {
          receitaId: 2, degustadorId: 3, data: '2026-11-22', nota: 8.5
        });
        assert(ok.ok === true, 'Degustação válida deveria passar');
        const err = ChefValidators.validarDegustacao(db, {
          receitaId: 2, degustadorId: 3, data: '2026-11-22', nota: 11
        });
        assert(err.ok === false, 'Nota > 10 deveria falhar');
      }
    },
    {
      id: 'CT-12',
      nome: 'Publicar livro com receita já publicada anteriormente (permitido)',
      fn: function () {
        const db = freshDB();
        const liv = {
          titulo: 'Clássicos Revisitados',
          isbn: '978-85-333-0888-8',
          editorId: 4,
          receitasIds: [1] // REC-001 já está no livro 1
        };
        const r = ChefValidators.validarLivro(db, liv);
        assert(r.ok === true, 'Livros podem conter receitas já publicadas em outros livros');
      }
    },
    {
      id: 'CT-13',
      nome: 'Bloquear livro com ISBN ou título duplicado',
      fn: function () {
        const db = freshDB();
        const rIsbn = ChefValidators.validarLivro(db, {
          titulo: 'Livro Diferente', isbn: '978-85-333-0227-3', editorId: 4, receitasIds: [1]
        });
        assert(rIsbn.ok === false, 'ISBN duplicado deveria falhar');
        const rTit = ChefValidators.validarLivro(db, {
          titulo: 'Sabores da Casa - Vol. 1', isbn: '978-85-333-9999-9', editorId: 4, receitasIds: [1]
        });
        assert(rTit.ok === false, 'Título duplicado deveria falhar');
      }
    },
    {
      id: 'CT-14',
      nome: 'Validar regra do prazo de 45 dias para cozinheiro recém-contratado',
      fn: function () {
        const db = freshDB();
        const novoChef = { id: 99, cargo: 'Cozinheiro', dataIngresso: '2026-11-10' };
        const stNoPrazo = ChefValidators.statusPrazoCozinheiro(db, novoChef, '2026-11-26');
        assert(stNoPrazo.emDia === true, 'Com 16 dias deveria estar dentro do prazo de 45 dias');
        const stAtrasado = ChefValidators.statusPrazoCozinheiro(db, novoChef, '2027-01-15');
        assert(stAtrasado.emDia === false, 'Após 45 dias sem receita deveria sinalizar atraso');
      }
    },
    {
      id: 'CT-15',
      nome: 'Detectar degustadores que ainda não realizaram nenhum teste',
      fn: function () {
        const db = freshDB();
        assert(ChefValidators.degustadoresSemTeste(db).length === 0, 'Seed inicial tem degustador com teste');
        db.empregados.push({ id: 10, rg: '88.888.888-8', nome: 'Ana Teste', cargo: 'Degustador', dataIngresso: '2026-11-20', salario: 4200 });
        assert(ChefValidators.degustadoresSemTeste(db).length === 1, 'Deveria detectar 1 degustador sem teste');
      }
    },
    {
      id: 'CT-16',
      nome: 'Permitir categoria recém-criada sem receitas vinculadas',
      fn: function () {
        const db = freshDB();
        const r = ChefValidators.validarCategoria(db, 'Vegano');
        assert(r.ok === true, 'Nova categoria deveria ser aceita mesmo sem receitas');
      }
    }
  ];

  function runAll() {
    let passed = 0;
    const rows = tests.map(function (t) {
      const t0 = performance.now();
      try {
        t.fn();
        passed++;
        const dt = (performance.now() - t0).toFixed(2);
        return { id: t.id, nome: t.nome, status: 'APROVADO', detalhe: 'OK (' + dt + ' ms)' };
      } catch (err) {
        const dt = (performance.now() - t0).toFixed(2);
        return { id: t.id, nome: t.nome, status: 'REPROVADO', detalhe: err.message + ' (' + dt + ' ms)' };
      }
    });

    const summary = document.getElementById('test-summary');
    const tbody = document.getElementById('test-results');
    const pct = ((passed / tests.length) * 100).toFixed(1);
    summary.innerHTML =
      '<div class="stat-card"><div class="label">Total de Testes</div><div class="value">' + tests.length + '</div></div>' +
      '<div class="stat-card"><div class="label">Aprovados</div><div class="value" style="color:#15803d;">' + passed + '</div></div>' +
      '<div class="stat-card"><div class="label">Reprovados</div><div class="value" style="color:#b91c1c;">' + (tests.length - passed) + '</div></div>' +
      '<div class="stat-card"><div class="label">Taxa de Sucesso</div><div class="value">' + pct + '%</div></div>';

    tbody.innerHTML = rows.map(function (r) {
      const cls = r.status === 'APROVADO' ? 'badge-ok' : 'badge-err';
      return '<tr><td><strong>' + r.id + '</strong></td><td>' + r.nome + '</td>' +
        '<td><span class="badge ' + cls + '">' + r.status + '</span></td><td>' + r.detalhe + '</td></tr>';
    }).join('');
  }

  window.addEventListener('DOMContentLoaded', runAll);
  document.getElementById('btn-rerun').addEventListener('click', runAll);
})();
