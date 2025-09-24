// js/dashboard_barbeiro.js

const supabase = window.supabase;

function onlyDigits(v) { 
    return v ? v.toString().replace(/\D/g, '') : ''; 
}

// Elementos da interface (Certifique-se que os IDs no HTML estão corretos)
const logoutBarbeiro = document.getElementById('logoutBarbeiro');
const formHorarios = document.getElementById('formHorarios');
const horarioDia = document.getElementById('horario-dia');
const horarioInicio = document.getElementById('horario-inicio');
const horarioFim = document.getElementById('horario-fim');
const horarioMessage = document.getElementById('horarioMessage');

const agendamentosTableBody = document.getElementById('agendamentosTableBody');
const horariosDisponiveisTableBody = document.getElementById('horariosDisponiveisTableBody');
const formFecharDia = document.getElementById('formFecharDia');
const dataFecharDia = document.getElementById('dataFecharDia');
const fecharDiaMessage = document.getElementById('fecharDiaMessage');
const diasFechadosTableBody = document.getElementById('diasFechadosTableBody');

// Novos elementos para os indicadores
const agendamentosConfirmadosCount = document.getElementById('agendamentosConfirmadosCount');
const pagamentosConfirmadosCount = document.getElementById('pagamentosConfirmadosCount');

// Novos elementos para as funcionalidades de PIX e Serviços
const formPix = document.getElementById('formPix');
const pixFile = document.getElementById('pixFile');
const pixKey = document.getElementById('pixKey');
const pixMessage = document.getElementById('pixMessage');
const currentPixQrCode = document.getElementById('currentPixQrCode');

const formCadastroServico = document.getElementById('formCadastroServico');
const servicoNome = document.getElementById('servicoNome');
const servicoValor = document.getElementById('servicoValor');
const servicoMessage = document.getElementById('servicoMessage');
const servicosTableBody = document.getElementById('servicosTableBody');

const userAvatar = document.getElementById('userAvatar');
const userName = document.getElementById('userName');

const formUploadAvatar = document.getElementById('formUploadAvatar');
const avatarFile = document.getElementById('avatarFile');
const uploadMessage = document.getElementById('uploadMessage');
const uploadModal = new bootstrap.Modal(document.getElementById('uploadModal'));

let currentUser;
let appointments = []; // Variável global para armazenar os agendamentos


// =========================================================
// FUNÇÕES DE AÇÃO - DEFINIDAS NO ESCOPO GLOBAL
// =========================================================

async function confirmAppointment(id, whatsapp, nomeCliente) {
    if (confirm(`Tem certeza que deseja confirmar o agendamento de ${nomeCliente}?`)) {
        const { error } = await supabase
            .from('agendamentos')
            .update({ status: 'confirmado' })
            .eq('id', id);

        if (error) {
            console.error('Erro ao confirmar agendamento:', error);
            alert('Erro ao confirmar agendamento. Tente novamente.');
        } else {
            alert('Agendamento confirmado com sucesso!');
            await loadAppointments();
        }
    }
}
window.confirmAppointment = confirmAppointment;

async function declineAppointment(id, whatsapp, nomeCliente) {
    if (confirm(`Tem certeza que deseja recusar o agendamento de ${nomeCliente}?`)) {
        const { error } = await supabase
            .from('agendamentos')
            .update({ status: 'cancelado' })
            .eq('id', id);

        if (error) {
            console.error('Erro ao recusar agendamento:', error);
            alert('Erro ao recusar agendamento. Tente novamente.');
        } else {
            alert('Agendamento recusado com sucesso!');
            await loadAppointments();
        }
    }
}
window.declineAppointment = declineAppointment;

async function confirmPayment(agendamentoId) {
    if (confirm('Tem certeza que deseja confirmar o pagamento deste agendamento?')) {
        const { error } = await supabase
            .from('agendamentos')
            .update({ status_pagamento: 'confirmado' })
            .eq('id', agendamentoId);

        if (error) {
            console.error('Erro ao confirmar pagamento:', error);
            alert('Erro ao confirmar pagamento. Tente novamente.');
        } else {
            alert('Pagamento confirmado com sucesso!');
            await loadAppointments();
            await loadConfirmedCounts();
        }
    }
}
window.confirmPayment = confirmPayment;

function confirmRemoval(id, type) {
    const message = type === 'horario' ? 'Tem certeza que deseja excluir este horário?' : 'Tem certeza que deseja remover este dia fechado?';
    if (confirm(message)) {
        if (type === 'horario') {
            removeTimeSlot(id);
        } else {
            removeClosedDay(id);
        }
    }
}
window.confirmRemoval = confirmRemoval;

async function removeTimeSlot(slotId) {
    const { error } = await supabase
        .from('horarios_disponiveis')
        .delete()
        .eq('id', slotId);

    if (error) {
        console.error('Erro ao excluir horário:', error);
        alert('Erro ao excluir horário. Tente novamente.');
    } else {
        await loadAvailableTimeSlots();
    }
}
window.removeTimeSlot = removeTimeSlot;

async function removeClosedDay(dayId) {
    const { error } = await supabase
        .from('dias_fechados')
        .delete()
        .eq('id', dayId);

    if (error) {
        console.error('Erro ao remover dia fechado:', error);
        alert('Erro ao remover dia fechado. Tente novamente.');
    } else {
        await loadClosedDays();
    }
}
window.removeClosedDay = removeClosedDay;

async function deleteService(servicoId) {
    if (!confirm('Tem certeza que deseja excluir este serviço?')) {
        return;
    }

    const { error } = await supabase
        .from('servicos')
        .delete()
        .eq('id', servicoId);

    if (error) {
        console.error('Erro ao excluir serviço:', error);
        alert('Erro ao excluir serviço. Tente novamente.');
    } else {
        await loadServices();
    }
}
window.deleteService = deleteService;

// Nova função para confirmar e notificar o agendamento via WhatsApp
async function confirmAndNotify(appointmentId) {
    const appointment = appointments.find(app => app.id === appointmentId);
    
    if (!appointment || !appointment.cliente || !appointment.cliente.telefone) {
        alert('Número de telefone do cliente não encontrado.');
        return;
    }
    
    const { error } = await supabase
        .from('agendamentos')
        .update({ status: 'confirmado' })
        .eq('id', appointmentId);
    
    if (error) {
        console.error('Erro ao confirmar agendamento:', error);
        alert('Erro ao confirmar o agendamento.');
        return;
    }
    
    const message = `Olá, ${appointment.cliente.nome}! Seu agendamento para o serviço "${appointment.servico.nome}" no dia ${new Date(appointment.data_hora).toLocaleDateString('pt-BR')} foi confirmado com sucesso.`;
    
    const whatsappLink = `https://wa.me/55${onlyDigits(appointment.cliente.telefone)}?text=${encodeURIComponent(message)}`;
    
    window.open(whatsappLink, '_blank');
    
    loadAppointments();
}
window.confirmAndNotify = confirmAndNotify;

// Nova função para marcar o atendimento como concluído
async function concludeAppointment(appointmentId) {
    const { error } = await supabase
        .from('agendamentos')
        .update({ status: 'concluido' })
        .eq('id', appointmentId);
    
    if (error) {
        console.error('Erro ao concluir agendamento:', error);
        alert('Erro ao concluir o agendamento.');
        return;
    }
    
    loadAppointments();
}
window.concludeAppointment = concludeAppointment;


// =========================================================
// FUNÇÕES PARA CARREGAR DADOS
// =========================================================

async function checkAuthAndLoadData() {
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
        alert('Acesso negado. Por favor, faça login.');
        window.location.href = 'index.html';
        return;
    }

    const { data: userData, error: userError } = await supabase
        .from('usuarios')
        .select('role, nome, avatar_url')
        .eq('id', user.id)
        .single();
    
    if (userError || !userData || userData.role !== 'barbeiro') {
        alert('Acesso negado. Você não tem permissão para acessar esta página.');
        window.location.href = 'index.html';
        return;
    }
    
    currentUser = user; 

    if (userName) {
        userName.textContent = userData.nome || 'Barbeiro';
    }
    if (userAvatar) {
        userAvatar.src = userData.avatar_url || 'https://via.placeholder.com/40';
    }

    await loadConfirmedCounts();
    await loadAppointments();
    await loadAvailableTimeSlots();
    await loadClosedDays();
    await loadPixData();
    await loadServices();
}

async function loadConfirmedCounts() {
    // 1. Baixar todos os agendamentos do barbeiro
    const { data, error } = await supabase
        .from('agendamentos')
        .select('id, status, status_pagamento')
        .eq('barbeiro_id', currentUser.id);

    if (error) {
        console.error('Erro ao carregar dados para contagem:', error);
        return;
    }

    // 2. Contar manualmente no lado do cliente
    let confirmedAppointments = 0;
    let confirmedPayments = 0;

    data.forEach(appointment => {
        if (appointment.status === 'confirmado') {
            confirmedAppointments++;
        }
        if (appointment.status_pagamento === 'confirmado') {
            confirmedPayments++;
        }
    });

    // 3. Atualizar os indicadores
    if (agendamentosConfirmadosCount) {
        agendamentosConfirmadosCount.textContent = confirmedAppointments;
    }
    if (pagamentosConfirmadosCount) {
        pagamentosConfirmadosCount.textContent = confirmedPayments;
    }
}

// Função para carregar os agendamentos
async function loadAppointments() {
    const { data, error } = await supabase
        .from('agendamentos')
        .select(`
            id,
            data_hora,
            status,
            status_pagamento,
            cliente:cliente_id(nome, telefone),
            servico:servico_id(nome, valor)
        `)
        .eq('barbeiro_id', currentUser.id)
        .order('data_hora', { ascending: true });

    if (error) {
        console.error('Erro ao carregar agendamentos:', error);
        agendamentosTableBody.innerHTML = `<tr><td colspan="5" class="text-danger text-center">Erro ao carregar agendamentos.</td></tr>`;
        return;
    }
    
    appointments = data;

    agendamentosTableBody.innerHTML = '';
    if (appointments.length === 0) {
        agendamentosTableBody.innerHTML = `<tr><td colspan="5" class="text-muted text-center">Nenhum agendamento pendente.</td></tr>`;
        return;
    }

    appointments.forEach(appointment => {
        const row = document.createElement('tr');
        
        let combinedStatusText = '';
        let combinedStatusClass = '';

        if (appointment.status === 'concluido') {
            combinedStatusText = 'Concluído';
            combinedStatusClass = 'bg-secondary'; 
        } else if (appointment.status === 'cancelado') {
            combinedStatusText = 'Cancelado';
            combinedStatusClass = 'bg-danger';
        } else if (appointment.status === 'confirmado' && appointment.status_pagamento === 'confirmado') {
            combinedStatusText = 'Pagamento Confirmado';
            combinedStatusClass = 'bg-success';
        } else if (appointment.status === 'confirmado' && appointment.status_pagamento === 'pendente') {
            combinedStatusText = 'Aguardando Pagamento';
            combinedStatusClass = 'bg-primary';
        } else { // status === 'pendente'
            combinedStatusText = 'Aguardando Confirmação';
            combinedStatusClass = 'bg-warning';
        }
        
        const nomeCliente = appointment.cliente ? appointment.cliente.nome : 'Cliente Indisponível';
        const nomeServico = appointment.servico ? appointment.servico.nome : 'Serviço Indisponível';
        const valorServico = appointment.servico ? `R$ ${appointment.servico.valor.toFixed(2)}` : 'N/A';
        
        row.innerHTML = `
            <td>${nomeCliente}</td>
            <td>${nomeServico}</td>
            <td>${valorServico}</td>
            <td>${new Date(appointment.data_hora).toLocaleString('pt-BR')}</td>
            <td>
                <span class="badge ${combinedStatusClass} rounded-pill">${combinedStatusText}</span>
            </td>
            <td>
                ${appointment.status === 'pendente' ? `
                <div class="d-flex mt-2">
                    <button class="btn btn-sm btn-success me-2" onclick="confirmAndNotify('${appointment.id}')">Confirmar</button>
                    <button class="btn btn-sm btn-danger" onclick="declineAppointment('${appointment.id}')">Recusar</button>
                </div>
                ` : appointment.status === 'confirmado' && appointment.status_pagamento !== 'confirmado' ? `
                <div class="d-flex mt-2">
                    <button class="btn btn-sm btn-primary" onclick="confirmPayment('${appointment.id}')">Confirmar Pagamento</button>
                </div>
                ` : appointment.status === 'confirmado' && appointment.status_pagamento === 'confirmado' ? `
                <div class="d-flex mt-2">
                    <button class="btn btn-sm btn-dark" onclick="concludeAppointment('${appointment.id}')">Atendimento Concluído</button>
                </div>
                ` : ''}
            </td>
        `;
        agendamentosTableBody.appendChild(row);
    });
}


async function loadAvailableTimeSlots() {
    const { data: timeSlots, error } = await supabase
        .from('horarios_disponiveis')
        .select('id, data_hora')
        .eq('barbeiro_id', currentUser.id)
        .order('data_hora', { ascending: true });

    if (error) {
        console.error('Erro ao carregar horários disponíveis:', error);
        horariosDisponiveisTableBody.innerHTML = `<tr><td colspan="3" class="text-danger text-center">Erro ao carregar horários disponíveis.</td></tr>`;
        return;
    }

    horariosDisponiveisTableBody.innerHTML = '';
    if (timeSlots.length === 0) {
        horariosDisponiveisTableBody.innerHTML = `<tr><td colspan="3" class="text-muted text-center">Nenhum horário cadastrado.</td></tr>`;
        return;
    }

    timeSlots.forEach(slot => {
        const row = document.createElement('tr');
        const date = new Date(slot.data_hora);
        const dateString = date.toLocaleDateString('pt-BR');
        const timeString = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

        row.innerHTML = `
            <td>${dateString}</td>
            <td>${timeString}</td>
            <td>
                <button class="btn btn-danger btn-sm" onclick="confirmRemoval('${slot.id}', 'horario')">
                    <i class="bi bi-trash"></i> Excluir
                </button>
            </td>
        `;
        horariosDisponiveisTableBody.appendChild(row);
    });
}

async function loadClosedDays() {
    const { data: closedDays, error } = await supabase
        .from('dias_fechados')
        .select('id, data_fechada')
        .eq('barbeiro_id', currentUser.id)
        .order('data_fechada', { ascending: true });

    if (error) {
        console.error('Erro ao carregar dias fechados:', error);
        diasFechadosTableBody.innerHTML = `<tr><td colspan="2" class="text-danger text-center">Erro ao carregar dias fechados.</td></tr>`;
        return;
    }

    diasFechadosTableBody.innerHTML = '';
    if (closedDays.length === 0) {
        diasFechadosTableBody.innerHTML = `<tr><td colspan="2" class="text-muted text-center">Nenhum dia fechado.</td></tr>`;
        return;
    }

    closedDays.forEach(day => {
        const row = document.createElement('tr');
        const date = new Date(day.data_fechada + 'T00:00:00');
        const dateString = date.toLocaleDateString('pt-BR');

        row.innerHTML = `
            <td>${dateString}</td>
            <td>
                <button class="btn btn-danger btn-sm" onclick="confirmRemoval('${day.id}', 'dia')">
                    <i class="bi bi-trash"></i> Excluir
                </button>
            </td>
        `;
        diasFechadosTableBody.appendChild(row);
    });
}

async function loadPixData() {
    const { data, error } = await supabase
        .from('usuarios')
        .select('pix_key, pix_qrcode_url')
        .eq('id', currentUser.id)
        .single();

    if (error) {
        console.error('Erro ao carregar dados PIX:', error);
        return;
    }

    if (pixKey && data.pix_key) {
        pixKey.value = data.pix_key;
    }
    if (currentPixQrCode && data.pix_qrcode_url) {
        currentPixQrCode.src = data.pix_qrcode_url;
    }
}

async function loadServices() {
    const { data, error } = await supabase
        .from('servicos')
        .select('*')
        .eq('barbeiro_id', currentUser.id)
        .order('nome', { ascending: true });

    if (error) {
        console.error('Erro ao carregar serviços:', error);
        servicosTableBody.innerHTML = '<tr><td colspan="3" class="text-danger text-center">Erro ao carregar serviços.</td></tr>';
        return;
    }

    servicosTableBody.innerHTML = '';
    if (data.length === 0) {
        servicosTableBody.innerHTML = '<tr><td colspan="3" class="text-muted text-center">Nenhum serviço cadastrado.</td></tr>';
        return;
    }
    
    data.forEach(servico => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${servico.nome}</td>
            <td>R$ ${servico.valor.toFixed(2)}</td>
            <td>
                <button class="btn btn-sm btn-danger" onclick="deleteService('${servico.id}')">Excluir</button>
            </td>
        `;
        servicosTableBody.appendChild(row);
    });
}


// =========================================================
// LÓGICA DE EVENTOS
// =========================================================

if (formHorarios) {
    formHorarios.addEventListener('submit', async (e) => {
        e.preventDefault();
        const dia = horarioDia.value;
        const inicio = horarioInicio.value;
        const fim = horarioFim.value;

        if (new Date(`${dia}T${inicio}:00`) >= new Date(`${dia}T${fim}:00`)) {
            horarioMessage.textContent = 'O horário de início deve ser anterior ao horário de fim.';
            horarioMessage.style.color = 'red';
            return;
        }

        const horarios = [];
        let horaAtual = new Date(`${dia}T${inicio}:00`);
        const horaFim = new Date(`${dia}T${fim}:00`);

        while (horaAtual < horaFim) {
            horarios.push({
                barbeiro_id: currentUser.id,
                data_hora: horaAtual.toISOString(),
                status: 'disponivel'
            });
            horaAtual.setMinutes(horaAtual.getMinutes() + 30);
        }

        if (horarios.length === 0) {
            horarioMessage.textContent = 'Nenhum horário gerado. Verifique os horários de início e fim.';
            horarioMessage.style.color = 'red';
            return;
        }

        const { data, error } = await supabase
            .from('horarios_disponiveis')
            .insert(horarios);

        if (error) {
            console.error('Erro ao adicionar horários:', error);
            horarioMessage.textContent = 'Erro ao adicionar horários. Tente novamente.';
            horarioMessage.style.color = 'red';
        } else {
            horarioMessage.textContent = `${horarios.length} horários foram adicionados com sucesso!`;
            horarioMessage.style.color = 'green';
            formHorarios.reset();
            await loadAvailableTimeSlots();
        }
    });
}

if (formFecharDia) {
    formFecharDia.addEventListener('submit', async (e) => {
        e.preventDefault();
        const dataParaFechar = dataFecharDia.value;

        if (!dataParaFechar) {
            fecharDiaMessage.textContent = 'Por favor, selecione uma data.';
            fecharDiaMessage.style.color = 'red';
            return;
        }

        const { data: agendamentosDoDia, error: agendamentosError } = await supabase
            .from('agendamentos')
            .select('*')
            .eq('barbeiro_id', currentUser.id)
            .gte('data_hora', `${dataParaFechar}T00:00:00.000Z`)
            .lt('data_hora', `${dataParaFechar}T23:59:59.999Z`);

        if (agendamentosError) {
            console.error('Erro ao buscar agendamentos:', agendamentosError);
            fecharDiaMessage.textContent = 'Erro ao verificar agendamentos. Tente novamente.';
            fecharDiaMessage.style.color = 'red';
            return;
        }

        const temAgendamentosPendentes = agendamentosDoDia.some(agendamento => agendamento.status === 'pendente' || agendamento.status === 'confirmado');
        if (temAgendamentosPendentes) {
            fecharDiaMessage.textContent = 'Não é possível fechar o dia. Você tem agendamentos pendentes ou confirmados.';
            fecharDiaMessage.style.color = 'red';
            return;
        }
        
        const { error: deleteError } = await supabase
            .from('horarios_disponiveis')
            .delete()
            .eq('barbeiro_id', currentUser.id)
            .gte('data_hora', `${dataParaFechar}T00:00:00.000Z`)
            .lt('data_hora', `${dataParaFechar}T23:59:59.999Z`);

        if (deleteError) {
            console.error('Erro ao fechar o dia:', deleteError);
            fecharDiaMessage.textContent = 'Erro ao fechar o dia. Tente novamente.';
            fecharDiaMessage.style.color = 'red';
        } else {
            const { error: insertClosedDayError } = await supabase
                .from('dias_fechados')
                .insert([{
                    barbeiro_id: currentUser.id,
                    data_fechada: dataParaFechar
                }]);
            
            if (insertClosedDayError) {
                console.error('Erro ao registrar dia fechado:', insertClosedDayError);
                fecharDiaMessage.textContent = 'O dia foi fechado, mas houve um erro ao registrar a informação.';
            }

            fecharDiaMessage.textContent = `Dia ${dataParaFechar} fechado com sucesso!`;
            fecharDiaMessage.style.color = 'green';
            formFecharDia.reset();
            await loadAvailableTimeSlots();
            await loadClosedDays();
        }
    });
}

if (formUploadAvatar) {
    formUploadAvatar.addEventListener('submit', async (e) => {
        e.preventDefault();
        const file = avatarFile.files[0];
        if (!file) {
            uploadMessage.textContent = 'Por favor, selecione um arquivo.';
            uploadMessage.style.color = 'red';
            return;
        }

        const fileName = `${currentUser.id}_${Date.now()}`;
        const filePath = `barbeiros/${fileName}`;

        uploadMessage.textContent = 'Enviando imagem...';
        uploadMessage.style.color = 'orange';

        const { data: uploadData, error: uploadError } = await supabase.storage
            .from('avatars')
            .upload(filePath, file);

        if (uploadError) {
            console.error('Erro ao fazer upload:', uploadError);
            uploadMessage.textContent = 'Erro no upload. Tente novamente.';
            uploadMessage.style.color = 'red';
            return;
        }

        const { data: { publicUrl } } = supabase.storage
            .from('avatars')
            .getPublicUrl(filePath);

        if (!publicUrl) {
            uploadMessage.textContent = 'Erro ao obter URL pública.';
            uploadMessage.style.color = 'red';
            return;
        }

        const { error: updateError } = await supabase
            .from('usuarios')
            .update({ avatar_url: publicUrl })
            .eq('id', currentUser.id);

        if (updateError) {
            console.error('Erro ao atualizar URL do avatar:', updateError);
            uploadMessage.textContent = 'Erro ao salvar o avatar. Tente novamente.';
            uploadMessage.style.color = 'red';
        } else {
            uploadMessage.textContent = 'Avatar atualizado com sucesso!';
            uploadMessage.style.color = 'green';
            userAvatar.src = publicUrl;
            setTimeout(() => {
                uploadModal.hide();
                uploadMessage.textContent = '';
            }, 1500);
        }
    });
}

if (formPix) {
    formPix.addEventListener('submit', async (e) => {
        e.preventDefault();
        pixMessage.textContent = 'Salvando...';
        pixMessage.style.color = 'orange';

        const chavePix = pixKey.value;
        const file = pixFile.files[0];
        let pixUrl = '';

        if (file) {
            const fileName = `${currentUser.id}_pix_qr`;
            const filePath = `pix/${fileName}`;

            const { data: uploadData, error: uploadError } = await supabase.storage
                .from('pix')
                .upload(filePath, file, { upsert: true });

            if (uploadError) {
                console.error('Erro no upload do QR Code PIX:', uploadError);
                pixMessage.textContent = 'Erro ao salvar QR Code. Tente novamente.';
                pixMessage.style.color = 'red';
                return;
            }

            const { data: { publicUrl } } = supabase.storage
                .from('pix')
                .getPublicUrl(filePath);

            pixUrl = publicUrl;
        }

        const updateData = {
            pix_key: chavePix
        };
        if (pixUrl) {
            updateData.pix_qrcode_url = pixUrl;
        }

        const { error } = await supabase
            .from('usuarios')
            .update(updateData)
            .eq('id', currentUser.id);

        if (error) {
            console.error('Erro ao salvar dados PIX:', error);
            pixMessage.textContent = 'Erro ao salvar dados PIX. Tente novamente.';
            pixMessage.style.color = 'red';
        } else {
            pixMessage.textContent = 'Dados PIX salvos com sucesso!';
            pixMessage.style.color = 'green';
            if (pixUrl) {
                currentPixQrCode.src = pixUrl;
            }
        }
    });
}

if (formCadastroServico) {
    formCadastroServico.addEventListener('submit', async (e) => {
        e.preventDefault();
        servicoMessage.textContent = 'Adicionando...';
        servicoMessage.style.color = 'orange';

        const nome = servicoNome.value;
        const valor = parseFloat(servicoValor.value);
        
        const { data, error } = await supabase
            .from('servicos')
            .insert([
                { barbeiro_id: currentUser.id, nome: nome, valor: valor }
            ]);

        if (error) {
            console.error('Erro ao adicionar serviço:', error);
            servicoMessage.textContent = 'Erro ao adicionar serviço. Tente novamente.';
            servicoMessage.style.color = 'red';
        } else {
            servicoMessage.textContent = 'Serviço adicionado com sucesso!';
            servicoMessage.style.color = 'green';
            formCadastroServico.reset();
            await loadServices();
        }
    });
}


if (logoutBarbeiro) {
    logoutBarbeiro.addEventListener('click', async () => {
        const { error } = await supabase.auth.signOut();
        if (error) {
            console.error('Erro ao fazer logout:', error);
        }
        window.location.href = 'index.html';
    });
}

document.addEventListener('DOMContentLoaded', checkAuthAndLoadData);

async function loadConfirmedCounts() {
    // 1. Baixar todos os agendamentos do barbeiro
    const { data, error } = await supabase
        .from('agendamentos')
        .select('id, status, status_pagamento')
        .eq('barbeiro_id', currentUser.id);

    if (error) {
        console.error('Erro ao carregar dados para contagem:', error);
        return;
    }

    // 2. Contar manualmente no lado do cliente
    let confirmedPayments = 0;
    let concludedAppointments = 0;

    data.forEach(appointment => {
        if (appointment.status_pagamento === 'confirmado') {
            confirmedPayments++;
        }
        if (appointment.status === 'concluido') { 
            concludedAppointments++;
        }
    });

    // 3. Atualizar os indicadores
    const atendimentosConcluidosCount = document.getElementById('atendimentosConcluidosCount'); 
    const pagamentosConfirmadosCount = document.getElementById('pagamentosConfirmadosCount');
    
    if (atendimentosConcluidosCount) { 
        atendimentosConcluidosCount.textContent = concludedAppointments;
    }
    if (pagamentosConfirmadosCount) {
        pagamentosConfirmadosCount.textContent = confirmedPayments;
    }
}