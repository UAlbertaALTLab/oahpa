// jQuery-only functions

// TODO: tooltip links does not show link cursor if you hover.

// Create a localisation tooltip for the text on HTML elements with class 
// "interface" when ALT key is hold down and mouse enteres the HTML element
function translate(event) {  
    if (event.altKey || event.altLeft) {
        $(this).children('span').removeAttr('class');
        $(this).children('span').setAttribute('class',"shortinfo_lang");      
    }
}

function restore_attr(event) {
    $(this).children('span').setAttribute('class',"invisible");
    this.setAttribute('class',"interface");    
}

function cleanup(str){
	return str.trim().replace(/[,.!]$/,'')
}

async function fetch_sounds(words, collections) {
	const urls = collections.map((collection) => new URL(`https://speech-db.altlab.app/${collection}/api/bulk_search`));
	const searchParams = new URLSearchParams();
	words.map(cleanup).filter((x) => x).forEach(element => {
		searchParams.append('q',element);
		searchParams.append('exact','true');
	});
	urls.forEach((url) => url.search = searchParams);
	return Promise.all(
		urls.map((url) => fetch(url).then((response) => response.json()).then((data) => data['matched_recordings'])))
		.then((collections) => {
			const recordings = new Map();
			words.forEach((word) => recordings.set(cleanup(word), []));
			collections.forEach((collection) =>
				collection.forEach((recording) =>
				recordings.get(cleanup(recording.wordform)).push(recording.recording_url)))
			return recordings
		})
}

function div_sound_full_answer(div){
	return div.getAttribute('data-sound-text1').trim()+" "+div.getAttribute('data-sound-text2').trim()+" "+div.getAttribute('data-sound-text3')

}

function add_speaker_to_sound_fetch_divs(){
	const recording_promise = fetch_sounds(
		Array.from($(".oahpa-sound-fetch").map((index, div) => {
			return div.getAttribute('data-sound-wordform')
		})).concat(Array.from($(".oahpa-sound-fetch-answer").map((index, div) => {
			return [
				div.getAttribute('data-sound-text1'),
				div.getAttribute('data-sound-text2'),
				div.getAttribute('data-sound-text3'),
				div_sound_full_answer(div)
			]
		})).flat()),
		["nehiyawetan","maskwacis"]);
	
	recording_promise.then((recordings) => {
		console.log(recordings)
		$(".oahpa-sound-fetch").each((index, div) => {
			const soundfiles = recordings.get(cleanup(div.getAttribute('data-sound-wordform')))
			if (soundfiles.length > 0){
				const audio = new Audio(soundfiles[0]);
				div.innerHTML = "&#x1F508;";
				div.addEventListener("click", () => {
					audio.play()
				})				
			} else {
				console.log("no sound for "+div.getAttribute('data-sound-wordform'))
			} 	
		});
		$(".oahpa-sound-fetch-answer").each((index, div) => {
			let text1 = recordings.get(cleanup(div.getAttribute('data-sound-text1')))
			let text2 = recordings.get(cleanup(div.getAttribute('data-sound-text2')))
			let text3 = recordings.get(cleanup(div.getAttribute('data-sound-text3')))
			let full_answer = recordings.get(cleanup(div_sound_full_answer(div)))
			let rotation = [];
			if (text1.length > 0 || text3.length > 0){
				let audio1 = (text1.length > 0) ? new Audio(text1[0]) : undefined;
				let audio3 = (text3.length > 0) ? new Audio(text3[0]) : undefined;
				rotation.push(() => {
					if (audio1){
						audio1.play().then(() => {
							if (audio3) {
								setTimeout(() => {
										audio3.play()
								}, 1000)
							}
						})
					} else {
						audio3.play()
					}
				})
			}
			if (full_answer.length > 0 || (text2.length > 0 && (text1.length > 0 || text3.length > 0))){
				if (full_answer.length > 0){
					let audio = new Audio(full_answer[0])
					rotation.push(() => {
						audio.play()
					})
				} else {
					let audio1 = (text1.length > 0) ? new Audio(text1[0]) : undefined;
					let audio2 = new Audio(text2[0]);
					let audio3 = (text3.length > 0) ? new Audio(text3[0]) : undefined;
					audio2.addEventListener("timeupdate", () => {
						if (audio2.ended && audio3) {
							console.log("ended audio2")
							setTimeout(() => {
								audio3.play()
							}, 300)
							}
						});
					if (audio1){
						audio1.addEventListener("timeupdate", () => {
							if (audio1.ended){
								console.log("ended audio1")
								setTimeout(() => {
									audio2.play()
								}, 300);
							}
						});
					}

					rotation.push(() => {
						if(audio1){
							audio1.play()
						} else {
							audio2.play()
						}
					});
				}
			}
			if (text2.length > 0){
				let audio = new Audio(text2[0])
				rotation.push(() => {
					audio.play()
				})
			}
			if (rotation.length > 0){
				div.innerHTML = "&#x1F508;";
				var i = 0
				div.addEventListener("click", () => {
					rotation[Math.abs(i % rotation.length)]();
					++i;
				});				
			} else {
				console.log("no sound for "+div.getAttribute('data-sound-wordform'))
			} 	
		});

	});
}

// Set up event handlers
$(document).ready(function(){
	$('.feedback').hide();
	set_tooltip_hrefs();

	$('input[type="text"]').keydown(next_field);
	$('a.link_tooltip').click(reveal_tooltip);
	$('a.feedback_link').click(reveal_feedback);
	
	$('select#id_semtype').change(function (e) {
			$('select#id_source').val('all') ;
			return false;
	});

	$('select#id_source').change(function (e) {
			$('select#id_semtype').val('all') ;
			return false;
	});
	
	$('select#grammarlink').change(function (e) {
			link = $('select#grammarlink#').val();
			window.open(link);
	});

	function change_page(e) {
	    link = $(e.target).val();
	    window.location = link;
	    return false;
	}

	$('#pos_menu select').change(change_page);
	$('div#settings select').not('.exclude_form_update').change(formsubmit);

    $('.interface').mouseenter(translate);
    $('.interface').mouseleave(restore_attr);
	
	disable_autocomplete();
});


function disable_autocomplete() {
	$('form#gameform')[0].setAttribute('autocomplete', 'off') ;

	for (var i = $('form#gameform input[type="text"]').length - 1; i >= 0; i--) {
		elem = $('form#gameform input[type="text"]')[i];
		elem.setAttribute('autocomplete', 'off') ;
	};

	return true; 
}

function set_tooltip_hrefs() {

	links = $('a.link_tooltip');

	for (var i = links.length - 1; i >= 0; i--) {
		link = links[i] ;

		link.setAttribute('href', '#');

	}

	return false;
}

//function disable_submit(e) {
	//$('input[type="submit"]').attr('disabled', 'true');
	//e.target.submit() ;
//}


function formsubmit (e) { 
	$('div#settings input[type="submit"]').click();
	$('input[type="submit"]').attr('disabled', 'disabled');
	return false;
}

function reveal_tooltip (event) {
	reveal_id = event.target.id.match(/(tooltip-\d)/);
	$('.tooltip').hide();
	$('#' + reveal_id).show();
	return false; 
}

function reveal_feedback (event) {
	reveal_id = event.target.id.match(/(feedback-\d)/)[0];
	$('.tooltip').hide();
	var offset = $(event.target).offset();
	offset.top -= 10;
	offset.left += 70;

	var el = $('#' + reveal_id);
	el.show().offset(offset);

	return false; 
}

// Switch to next field on enter, at end, go back to first empty field
// or focus test
function next_field (event) {
	if ((event.keyCode || event.which) == 13) {
		function first_empty (inputs) {
			return inputs[0];
		}
	
		current_id = event.target.id;
		match = current_id.match(/id_(\d)-answer/);
		count = parseFloat(match[1]) - 1;
		inputs = $('input[type="text"]');
	
		// Focus next
		$(inputs[count+1]).focus();
	
		if(count == 4){
			open_inputs = $("input:visible:enabled[type='text'][value='']").not(".nofocus");
			if (open_inputs.length == 0) {
				$('input[name="test"]').focus();
				return false;
			} else {
				open_inputs.slice(0, 1).focus();
				
			}
		}
		
		return false;
	}
	
}

function SetIndex(list,value) {
    if (value == "all") {
	   return;
    }
	if(list && list.options.length){ 
		for(var i=0; i<list.options.length; i++){ 
		if(list.options[i].value == "all"){ 
			list.selectedIndex = i; 
			return; 
			} 
		} 
	} 
}
	


// Non-jQuery functions that should probably be rewritten if they come into use.
//
// function selectsahka ( selectedtype )
// {
//     document.gameform.dialogue.value = selectedtype ;
//     document.gameform.submit() ;
// }


// function feedback(msg)
// {
//   var generator=window.open('','name','height=200,width=300');
//   generator.moveTo(50,50);
//   generator.document.write('<html><head><title>Tutorial</title>');
//   generator.document.write('</head><body>');
//   generator.document.write('<p>' + msg + '</p>');
//   generator.document.write('<p><a href="javascript:self.close()">close</a></p>');
//   generator.document.write('</body></html>');
//   generator.document.close();
// }


// function processvasta(event,form){
//     key = event.keyCode;
//     if (key==13){
//       form.submit();
//     }
//   }

// function sahkaSetFocus(){
// 
//   document.getElementByName('test').focus();
//   var node_list = document.getElementsByTagName('input');
// 	
//   for (var i = 0; i < node_list.length; i++) {
//     var node = node_list[i];
//     if (node.getAttribute('type') == 'text') {
//       node.focus();
//       }
//    }
// 
// } 

// function setFocus(form){
// 
//   if (form.gametype == "sahka") {
//     sahkaSetFocus();
//     return;
//   }
//   var node_list = document.getElementsByTagName('input');
//   var i=0;	
//   var found=0;
//   while (i < node_list.length & found==0) {
//     i++;
//     var node = node_list[i];
//     if (node.getAttribute('type') == 'text') {
//       node.focus();
//       found=1;
//     }
//   }
// } 

$(document).ready(function(){
    console.log("ready");

    $(window).resize(function(o){
        $('a.last').html(window.outerHeight);

    });

    // Add keyboard markup after inputs, and then initialize the
    // listeners
    (function(){
        // Add the keyboards
        $('input[type=text]').each(function(o, i){
            var i_id = $(this).attr('id');
            var input = this;

            var kbd = $( $('#kbd_template').html() );
            kbd.attr('data-for', i_id);

            $(input).before(kbd);

            $(input).focus(function(){
                $(kbd).show();
            });

            // Set some events to track where the click is
            $(kbd).mousedown(function() {
                window.click_in_keyboard = true;
            });

            $(kbd).bind('touchstart', function(){
                window.click_in_keyboard = true;
            });

            $(input).blur(function(o) {
                if (window.click_in_keyboard) {
                    window.click_in_keyboard = false;
                } else {
                    $(kbd).hide();
                }
            });

            $(kbd).find('a').click(function(_char){
                _im_listening = true;
                var _val = $(input).val()
                  , _c   = $(_char.target).attr('data-char')
                  ;

                insert_ind = _val.slice(0, input.selectionStart).length;
                text_max = _val.length;

                console.log(insert_ind);

                if (_c) {
                    var new_val = _val.slice(0, insert_ind) + _c + _val.slice(insert_ind, text_max);
                    $(input).val(new_val)
                            .trigger("keyup")
                            .focus()
                            ;
                }
                return false;
            });

			const sound = cleanup(input.getAttribute('data-oahpa-option'))
			if (sound) {
				const child = $('<li>').attr({'class': 'oahpa-sound-fetch', 'data-sound-wordform': sound});
				kbd.find("ul").prepend(child)
			}

        });

    })();

	add_speaker_to_sound_fetch_divs();
});

